import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Flight, FlightDocument, FlightStatus } from './schemas/flight.schema';
import { Airline, AirlineDocument } from '../airlines/schemas/airline.schema';
import { Airport, AirportDocument } from '../reference-data/schemas/airport.schema';
import { AirlinesService } from '../airlines/airlines.service';
import { FlightBooking } from '../flight-bookings/schemas/flight-booking.schema';
import { NotificationsService } from '../notifications/notifications.service';
import type { UserDocument } from '../users/schemas/user.schema';
import { CreateFlightDto } from './dto/create-flight.dto';
import { UpdateFlightDto } from './dto/update-flight.dto';
import { CabinDto, UpdateCabinDto } from './dto/cabin.dto';
import { SearchFlightsDto } from './dto/search-flights.dto';
import {
  localDayToUtcRange,
  localToUtc,
  utcToLocalDate,
  utcToLocalDateTime,
} from './utils/timezone.util';

// Shape of one cabin in API responses (FLT-17)
type CabinView = {
  id: Types.ObjectId;
  class: string;
  price: number;
  seatsRemaining: number;
  freeBags: number;
  maxBagWeightKg: number;
};

@Injectable()
export class FlightsService {
  constructor(
    @InjectModel(Flight.name) private readonly flightModel: Model<FlightDocument>,
    @InjectModel(Airline.name) private readonly airlineModel: Model<AirlineDocument>,
    @InjectModel(Airport.name) private readonly airportModel: Model<AirportDocument>,
    private readonly airlinesService: AirlinesService,
    @InjectModel(FlightBooking.name) private readonly bookingModel: Model<any>,
    private readonly notificationsService: NotificationsService,
  ) {}

  // =============== helpers ===============

  // FLT-02: only airports from the reference list are accepted
  private async findAirportByCode(code: string): Promise<AirportDocument> {
    const airport = await this.airportModel.findOne({ iataCode: code.toUpperCase() });
    if (!airport) {
      throw new BadRequestException(`Unknown airport code '${code.toUpperCase()}'`);
    }
    return airport;
  }

  async findFlightOr404(id: string): Promise<FlightDocument> {
    if (!Types.ObjectId.isValid(id)) throw new NotFoundException('Flight not found');
    const flight = await this.flightModel.findById(id);
    if (!flight) throw new NotFoundException('Flight not found');
    return flight;
  }

  // Loads a flight and checks the moderator owns its airline (ACC-11)
  private async getOwnedFlight(id: string, user: UserDocument): Promise<FlightDocument> {
    const flight = await this.findFlightOr404(id);
    this.airlinesService.assertOwnsAirline(user, flight.airline);
    return flight;
  }

  // FLT-30: only Scheduled flights are editable
  private assertScheduled(flight: FlightDocument): void {
    if (flight.status !== FlightStatus.SCHEDULED) {
      throw new BadRequestException('Only scheduled flights can be changed');
    }
  }

  // FLT-03: arrival after departure (in UTC), departure not in the past
  private validateTimes(departure: Date, arrival: Date): void {
    if (arrival.getTime() <= departure.getTime()) {
      throw new BadRequestException('Arrival must be after departure');
    }
    if (departure.getTime() <= Date.now()) {
      throw new BadRequestException('Departure cannot be in the past');
    }
  }

  // Seats are taken (booked or held) when available < total
  private hasSeatsTaken(flight: FlightDocument): boolean {
    return flight.cabins.some((c) => c.availableSeats < c.totalSeats);
  }

  private async saveOrConflict(flight: FlightDocument): Promise<void> {
    try {
      await flight.save();
    } catch (err: any) {
      if (err?.code === 11000) {
        throw new ConflictException(
          `Flight ${flight.flightNumber} already exists on ${flight.departureLocalDate}`,
        );
      }
      throw err;
    }
  }

  // FLT-12: adults and children pay the cabin fare; infants pay 10% and take no seat
  passengerTotal(price: number, adults: number, children: number, infants: number): number {
    const total = price * (adults + children) + price * 0.1 * infants;
    return Math.round(total * 100) / 100;
  }

  // =============== POST /api/flights (FLT-03, FLT-04) ===============
  async create(dto: CreateFlightDto, user: UserDocument) {
    // The airline comes from the logged-in moderator, never from the body
    if (user.assignedProvider?.type !== 'airline') {
      throw new ForbiddenException('You are not assigned to an airline');
    }
    const airline = await this.airlineModel.findById(user.assignedProvider.id);
    if (!airline || !airline.isActive) {
      throw new ForbiddenException('Your airline does not exist or is deactivated');
    }

    const dep = await this.findAirportByCode(dto.departureAirport);
    const arr = await this.findAirportByCode(dto.arrivalAirport);
    if (dep._id.equals(arr._id)) {
      throw new BadRequestException('Departure and arrival airports must be different');
    }

    // Local wall-clock time at each airport -> UTC (FLT-03)
    const departureTime = localToUtc(dto.departureLocal, dep.timezone);
    const arrivalTime = localToUtc(dto.arrivalLocal, arr.timezone);
    this.validateTimes(departureTime, arrivalTime);

    const flight = new this.flightModel({
      airline: airline._id,
      flightNumber: dto.flightNumber,
      departureAirport: dep._id,
      arrivalAirport: arr._id,
      departureTime,
      arrivalTime,
      departureLocalDate: utcToLocalDate(departureTime, dep.timezone),
      // A new cabin starts with every seat available
      cabins: (dto.cabins ?? []).map((c) => ({ ...c, availableSeats: c.totalSeats })),
    });
    await this.saveOrConflict(flight);
    return this.findDetails(flight._id.toString());
  }

  // =============== POST /api/flights/:id/cabins (FLT-04) ===============
  async addCabin(flightId: string, dto: CabinDto, user: UserDocument) {
    const flight = await this.getOwnedFlight(flightId, user);
    this.assertScheduled(flight);

    // Atomic: push only if this class is not already on the flight
    const updated = await this.flightModel.findOneAndUpdate(
      { _id: flight._id, 'cabins.class': { $ne: dto.class } },
      { $push: { cabins: { ...dto, availableSeats: dto.totalSeats } } },
      { new: true },
    );
    if (!updated) {
      throw new ConflictException(`Cabin '${dto.class}' already exists on this flight`);
    }
    return this.findDetails(flightId);
  }

  // =============== PATCH /api/flights/:id/cabins/:cabinId (FLT-04, FLT-05) ===============
  async updateCabin(flightId: string, cabinId: string, dto: UpdateCabinDto, user: UserDocument) {
    const flight = await this.getOwnedFlight(flightId, user);
    this.assertScheduled(flight);
    if (!Types.ObjectId.isValid(cabinId)) throw new NotFoundException('Cabin not found');
    const cabin = flight.cabins.id(cabinId);
    if (!cabin) throw new NotFoundException('Cabin not found');

    const set: Record<string, number> = {};
    const update: Record<string, unknown> = { $set: set };
    // Conditions the cabin must still meet at the moment of the update
    const cabinMatch: Record<string, unknown> = { _id: cabin._id };

    // Price changes do not affect existing bookings (they store their own price)
    if (dto.price !== undefined) set['cabins.$.price'] = dto.price;

    if (dto.totalSeats !== undefined) {
      const taken = cabin.totalSeats - cabin.availableSeats; // booked + held
      if (dto.totalSeats < taken) {
        throw new BadRequestException(
          `Cannot reduce seats below ${taken} already booked or held`,
        );
      }
      const delta = dto.totalSeats - cabin.totalSeats;
      set['cabins.$.totalSeats'] = dto.totalSeats;
      update.$inc = { 'cabins.$.availableSeats': delta };
      // Only apply if nobody booked/held seats since we read the cabin
      cabinMatch.totalSeats = cabin.totalSeats;
      cabinMatch.availableSeats = { $gte: -delta };
    }

    if (Object.keys(set).length === 0) {
      throw new BadRequestException('Nothing to update');
    }

    const updated = await this.flightModel.findOneAndUpdate(
      { _id: flight._id, cabins: { $elemMatch: cabinMatch } },
      update,
      { new: true },
    );
    if (!updated) {
      throw new ConflictException('Seats changed at the same time, please try again');
    }
    return this.findDetails(flightId);
  }

  // =============== PATCH /api/flights/:id (FLT-05) ===============
  async update(flightId: string, dto: UpdateFlightDto, user: UserDocument) {
    const flight = await this.getOwnedFlight(flightId, user);
    this.assertScheduled(flight);

    const changingAirports = dto.departureAirport !== undefined || dto.arrivalAirport !== undefined;
    if (changingAirports && this.hasSeatsTaken(flight)) {
      throw new BadRequestException('Airports cannot be changed once the flight has bookings');
    }

    const dep = dto.departureAirport
      ? await this.findAirportByCode(dto.departureAirport)
      : await this.airportModel.findById(flight.departureAirport);
    const arr = dto.arrivalAirport
      ? await this.findAirportByCode(dto.arrivalAirport)
      : await this.airportModel.findById(flight.arrivalAirport);
    if (!dep || !arr) throw new NotFoundException('Airport not found');
    if (dep._id.equals(arr._id)) {
      throw new BadRequestException('Departure and arrival airports must be different');
    }

    const departureTime = dto.departureLocal
      ? localToUtc(dto.departureLocal, dep.timezone)
      : flight.departureTime;
    const arrivalTime = dto.arrivalLocal
      ? localToUtc(dto.arrivalLocal, arr.timezone)
      : flight.arrivalTime;
    this.validateTimes(departureTime, arrivalTime);

    const timesChanged =
      departureTime.getTime() !== flight.departureTime.getTime() ||
      arrivalTime.getTime() !== flight.arrivalTime.getTime();

    flight.departureAirport = dep._id;
    flight.arrivalAirport = arr._id;
    flight.departureTime = departureTime;
    flight.arrivalTime = arrivalTime;
    flight.departureLocalDate = utcToLocalDate(departureTime, dep.timezone);
    await this.saveOrConflict(flight);

    // FLT-05: any time change -> in-app notification to passengers with Confirmed bookings
    if (timesChanged) {
      const affected = await this.bookingModel
        .find({
          status: 'confirmed',
          $or: [{ 'outbound.flight': flight._id }, { 'returnSegment.flight': flight._id }],
        })
        .select('user reference');
      for (const b of affected) {
        await this.notificationsService.notify(
          b.user,
          'flight_schedule_changed',
          `Flight ${flight.flightNumber} has a new schedule (booking ${b.reference})`,
          `/flights/${flight._id}`,
        );
      }
    }
    // -> added together with the flight-bookings module
    return this.findDetails(flightId);
  }

  // =============== GET /api/flights/:id (FLT-17) - public ===============
  async findDetails(id: string) {
    if (!Types.ObjectId.isValid(id)) throw new NotFoundException('Flight not found');
    const flight = await this.flightModel
      .findById(id)
      .populate('airline')
      .populate('departureAirport')
      .populate('arrivalAirport')
      .lean();
    if (!flight) throw new NotFoundException('Flight not found');
    return this.toView(flight);
  }

  // Shapes a populated flight for responses:
  // UTC + local times (GEN-06), duration and seats remaining (FLT-17)
  toView(f: any) {
    const dep = f.departureAirport;
    const arr = f.arrivalAirport;
    const airline = f.airline;
    const departureTime = new Date(f.departureTime);
    const arrivalTime = new Date(f.arrivalTime);
    return {
      id: f._id,
      flightNumber: f.flightNumber,
      status: f.status,
      airline: { id: airline._id, name: airline.name, code: airline.code, logo: airline.logo },
      departure: {
        airport: dep.iataCode,
        name: dep.name,
        timezone: dep.timezone,
        timeUtc: departureTime,
        timeLocal: utcToLocalDateTime(departureTime, dep.timezone),
      },
      arrival: {
        airport: arr.iataCode,
        name: arr.name,
        timezone: arr.timezone,
        timeUtc: arrivalTime,
        timeLocal: utcToLocalDateTime(arrivalTime, arr.timezone),
      },
      durationMinutes: Math.round((arrivalTime.getTime() - departureTime.getTime()) / 60000),
      cabins: (f.cabins as any[]).map((c: any): CabinView => ({
        id: c._id,
        class: c.class,
        price: c.price,
        seatsRemaining: c.availableSeats,
        freeBags: c.freeBags,
        maxBagWeightKg: c.maxBagWeightKg,
      })),
      baggagePolicy: airline.baggagePolicy,
      cancellationPolicy: airline.cancellationPolicy,
    };
  }

  // =============== GET /api/flights/search (FLT-11, FLT-12, FLT-15) - public ===============
  // Exported contract for Person 4 (itineraries, ITN-26): FlightsService.search(dto)
  async search(dto: SearchFlightsDto) {
    const adults = dto.adults ?? 1;
    const infants = dto.infants ?? 0;
    if (infants > adults) {
      throw new BadRequestException('There cannot be more infants than adults');
    }
    if (dto.minPrice !== undefined && dto.maxPrice !== undefined && dto.minPrice > dto.maxPrice) {
      throw new BadRequestException('minPrice cannot be greater than maxPrice');
    }
    if (dto.returnDate && dto.returnDate < dto.departureDate) {
      throw new BadRequestException('returnDate cannot be before departureDate');
    }

    const outbound = await this.searchOneWay(dto.from, dto.to, dto.departureDate, dto);
    if (!dto.returnDate) return outbound;

    // FLT-12 (a): round trip = outbound options + return options
    const inbound = await this.searchOneWay(dto.to, dto.from, dto.returnDate, dto);
    return { outbound, return: inbound };
  }

  private async searchOneWay(fromCode: string, toCode: string, localDate: string, dto: SearchFlightsDto) {
    const adults = dto.adults ?? 1;
    const children = dto.children ?? 0;
    const infants = dto.infants ?? 0;
    const seatsNeeded = adults + children; // infants take no seat (FLT-12)

    const dep = await this.findAirportByCode(fromCode);
    const arr = await this.findAirportByCode(toCode);

    // FLT-11: the date is a LOCAL date at the departure airport -> UTC range of that day
    const { start, end } = localDayToUtcRange(localDate, dep.timezone);
    const now = new Date();

    // Only active airlines (ACC-15), optionally one airline by code
    const airlineFilter: Record<string, unknown> = { isActive: true };
    if (dto.airline) airlineFilter.code = dto.airline.toUpperCase();
    const activeAirlines = await this.airlineModel.find(airlineFilter).select('_id').lean();
    const activeAirlineIds = activeAirlines.map((a) => a._id);

    // A matching cabin must have enough seats, the right class and a price in range
    const cabinMatch: Record<string, unknown> = { availableSeats: { $gte: seatsNeeded } };
    if (dto.cabinClass) cabinMatch.class = dto.cabinClass;
    const priceRange: Record<string, number> = {};
    if (dto.minPrice !== undefined) priceRange.$gte = dto.minPrice;
    if (dto.maxPrice !== undefined) priceRange.$lte = dto.maxPrice;
    if (Object.keys(priceRange).length > 0) cabinMatch.price = priceRange;

    const flights = await this.flightModel
      .find({
        departureAirport: dep._id,
        arrivalAirport: arr._id,
        status: FlightStatus.SCHEDULED, // FLT-30: only Scheduled flights are searchable
        airline: { $in: activeAirlineIds },
        departureTime: { $gte: start > now ? start : now, $lt: end }, // only future flights
        cabins: { $elemMatch: cabinMatch },
      })
      .populate('airline')
      .populate('departureAirport')
      .populate('arrivalAirport')
      .lean();

    const results = flights.map((f) => {
      const view = this.toView(f);
      // Show only the cabins that match, with the total for all passengers
      const cabins = view.cabins
        .filter(
          (c) =>
            c.seatsRemaining >= seatsNeeded &&
            (!dto.cabinClass || c.class === dto.cabinClass) &&
            (dto.minPrice === undefined || c.price >= dto.minPrice) &&
            (dto.maxPrice === undefined || c.price <= dto.maxPrice),
        )
        .map((c) => ({ ...c, totalPrice: this.passengerTotal(c.price, adults, children, infants) }));
      const lowestPrice = Math.min(...cabins.map((c) => c.price));
      return { ...view, cabins, lowestPrice };
    });

    // FLT-15: sort by price, duration or departure time
    const direction = dto.order === 'desc' ? -1 : 1;
    const sortBy = dto.sortBy ?? 'departureTime';
    const sortValue = (r: (typeof results)[number]): number =>
      sortBy === 'price'
        ? r.lowestPrice
        : sortBy === 'duration'
          ? r.durationMinutes
          : r.departure.timeUtc.getTime();
    results.sort((a, b) => (sortValue(a) - sortValue(b)) * direction);

    // Pagination (GEN-05), same shape as the team's paginate helper
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 10;
    const total = results.length;
    return {
      items: results.slice((page - 1) * limit, page * limit),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      message: total === 0 ? 'No flights found' : undefined,
    };
  }
}


