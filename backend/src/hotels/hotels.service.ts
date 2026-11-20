import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ClientSession, Connection, Model, Types } from 'mongoose';
import { AuditService } from '../audit/audit.service';
import { Role } from '../common/enums/role.enum';
import { paginate } from '../common/utils/paginate';
import { PLATFORM_CURRENCY } from '../flight-bookings/booking.constants';
import { HotelBooking, HotelBookingDocument } from '../hotel-bookings/schemas/hotel-booking.schema';
import { City, CityDocument } from '../reference-data/schemas/city.schema';
import { UploadsService } from '../uploads/uploads.service';
import type { UserDocument } from '../users/schemas/user.schema';
import { AddAvailabilityDto, AvailabilityAction, CalendarQueryDto, ChangeAvailabilityDto } from './dto/availability.dto';
import { CreateHotelDto, UpdateHotelDto } from './dto/hotel.dto';
import { HotelPoliciesDto } from './dto/hotel-policies.dto';
import { CreateRoomDto, UpdateRoomDto } from './dto/room.dto';
import { AvailableRoomsQueryDto, HotelReservationsQueryDto, SearchHotelsDto } from './dto/search-hotels.dto';
import { Hotel, HotelDocument } from './schemas/hotel.schema';
import { RoomNight, RoomNightDocument } from './schemas/room-night.schema';
import { Room, RoomDocument } from './schemas/room.schema';
import { canHostGuests, coversStay, subtractRange } from './utils/availability.util';
import { addDays, eachNight, parseDay, todayUtc, validateStay } from './utils/stay-dates.util';

const MAX_IMAGES = 5; // GEN-08: up to 5 images per hotel
const MAX_RANGE_DAYS = 366; // implementation decision: one change covers at most a year
const MAX_CALENDAR_DAYS = 62; // implementation decision: calendar shows at most ~2 months
const money = (n: number) => Math.round(n * 100) / 100;

@Injectable()
export class HotelsService {
  constructor(
    @InjectModel(Hotel.name) private readonly hotelModel: Model<HotelDocument>,
    @InjectModel(Room.name) private readonly roomModel: Model<RoomDocument>,
    @InjectModel(RoomNight.name) private readonly roomNightModel: Model<RoomNightDocument>,
    @InjectModel(HotelBooking.name) private readonly bookingModel: Model<HotelBookingDocument>,
    @InjectModel(City.name) private readonly cityModel: Model<CityDocument>,
    @InjectConnection() private readonly connection: Connection,
    private readonly uploadsService: UploadsService,
    private readonly auditService: AuditService,
  ) {}

  // ======================= helpers =======================

  // ACC-11: only the moderator assigned to THIS hotel may manage it (403 otherwise)
  assertOwnsHotel(user: UserDocument, hotelId: Types.ObjectId | string): void {
    const ownsIt =
      user.role === Role.HOTEL_MODERATOR &&
      user.assignedProvider?.type === 'hotel' &&
      user.assignedProvider.id.equals(hotelId);
    if (!ownsIt) {
      throw new ForbiddenException('You can only manage your assigned hotel');
    }
  }

  async findHotelOr404(id: string): Promise<HotelDocument> {
    if (!Types.ObjectId.isValid(id)) throw new NotFoundException('Hotel not found');
    const hotel = await this.hotelModel.findById(id);
    if (!hotel) throw new NotFoundException('Hotel not found');
    return hotel;
  }

  private async getOwnedHotel(id: string, user: UserDocument): Promise<HotelDocument> {
    const hotel = await this.findHotelOr404(id);
    this.assertOwnsHotel(user, hotel._id);
    return hotel;
  }

  private async getOwnedRoom(hotelId: string, roomId: string, user: UserDocument) {
    const hotel = await this.getOwnedHotel(hotelId, user);
    if (!Types.ObjectId.isValid(roomId)) throw new NotFoundException('Room not found');
    const room = await this.roomModel.findOne({ _id: roomId, hotel: hotel._id });
    if (!room) throw new NotFoundException('Room not found');
    return { hotel, room };
  }

  // GEN-12: the city must come from the reference list; we also copy its country
  private async cityInfo(cityId: string) {
    const city = await this.cityModel.findOne({ cityId });
    if (!city) {
      throw new BadRequestException(`Unknown city '${cityId}' (see GET /api/reference/cities)`);
    }
    return { city: city._id, cityId: city.cityId, countryCode: city.countryCode };
  }

  // Runs all writes inside ONE MongoDB transaction: they all succeed or none do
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

  private parseRange(fromText: string, toText: string) {
    const from = parseDay(fromText);
    const to = parseDay(toText);
    if (to < from) throw new BadRequestException('"to" cannot be before "from"');
    if (eachNight(from, addDays(to, 1)).length > MAX_RANGE_DAYS) {
      throw new BadRequestException(`A range can cover at most ${MAX_RANGE_DAYS} days`);
    }
    return { from, to };
  }

  // Is any night of this room (optionally between from and to) held or confirmed?
  private hasReservedNights(roomId: Types.ObjectId, from: Date, to?: Date) {
    const date: Record<string, Date> = { $gte: from };
    if (to) date.$lte = to;
    return this.roomNightModel.exists({ room: roomId, booking: { $ne: null }, date });
  }

  // ======================= hotel profile (HTL-01, HTL-02, HTL-09, HTL-10) =======================

  // POST /api/hotels - admin only
  async create(dto: CreateHotelDto, admin: UserDocument) {
    const location = await this.cityInfo(dto.cityId);
    const hotel = await this.hotelModel.create({ ...dto, ...location });
    await this.auditService.log(admin._id, 'HOTEL_CREATED', 'hotel', hotel._id, { name: hotel.name });
    return hotel;
  }

  // GET /api/hotels/:id - public, but a deactivated hotel is visible only to admins and its moderator
  async findPublic(id: string, user: UserDocument | null) {
    const hotel = await this.findHotelOr404(id);
    const isAdmin = user?.role === Role.ADMIN;
    const isOwner =
      user?.role === Role.HOTEL_MODERATOR &&
      user.assignedProvider?.type === 'hotel' &&
      user.assignedProvider.id.equals(hotel._id);
    if (!hotel.isActive && !isAdmin && !isOwner) {
      throw new NotFoundException('Hotel not found');
    }
    return hotel;
  }

  // PATCH /api/hotels/:id - the hotel's moderator
  async update(id: string, dto: UpdateHotelDto, user: UserDocument) {
    const hotel = await this.getOwnedHotel(id, user);
    const { cityId, ...rest } = dto;
    if (cityId !== undefined) Object.assign(hotel, await this.cityInfo(cityId));
    Object.assign(hotel, rest);
    return hotel.save();
  }

  // PUT /api/hotels/:id/policies (HTL-09, HTL-10)
  async setPolicies(id: string, dto: HotelPoliciesDto, user: UserDocument) {
    const hotel = await this.getOwnedHotel(id, user);
    if (dto.checkInTime !== undefined) hotel.checkInTime = dto.checkInTime;
    if (dto.checkOutTime !== undefined) hotel.checkOutTime = dto.checkOutTime;
    if (dto.otherRules !== undefined) hotel.policies.otherRules = dto.otherRules;
    if (dto.cancellationTiers !== undefined) {
      // Highest threshold first, so picking the right tier later is simple
      hotel.policies.cancellation.tiers = [...dto.cancellationTiers].sort(
        (a, b) => b.daysBeforeCheckIn - a.daysBeforeCheckIn,
      );
    }
    hotel.markModified('policies');
    return hotel.save();
  }

  // POST /api/hotels/:id/images (GEN-08) - Multer already saved the file before we get here
  async addImage(id: string, file: Express.Multer.File, user: UserDocument) {
    if (!file) throw new BadRequestException('No image file was sent (form field name: "image")');
    let hotel: HotelDocument;
    try {
      hotel = await this.getOwnedHotel(id, user);
      if (hotel.images.length >= MAX_IMAGES) {
        throw new BadRequestException(`A hotel can have at most ${MAX_IMAGES} images (GEN-08)`);
      }
    } catch (err) {
      // Not allowed -> do not keep the uploaded file on the server
      await this.uploadsService.deleteImage(file.filename).catch(() => undefined);
      throw err;
    }
    const image = await this.uploadsService.saveImage(file); // also checks it is a real JPG/PNG
    // Atomic: push only while the 5th slot (index 4) is still empty
    const updated = await this.hotelModel.findOneAndUpdate(
      { _id: hotel._id, 'images.4': { $exists: false } },
      { $push: { images: image } },
      { new: true },
    );
    if (!updated) {
      await this.uploadsService.deleteImage(image.id);
      throw new BadRequestException(`A hotel can have at most ${MAX_IMAGES} images (GEN-08)`);
    }
    return updated;
  }

  // DELETE /api/hotels/:id/images/:imageId
  async removeImage(id: string, imageId: string, user: UserDocument) {
    const hotel = await this.getOwnedHotel(id, user);
    const updated = await this.hotelModel.findOneAndUpdate(
      { _id: hotel._id, 'images.id': imageId },
      { $pull: { images: { id: imageId } } },
      { new: true },
    );
    if (!updated) throw new NotFoundException('Image not found on this hotel');
    await this.uploadsService.deleteImage(imageId);
    return updated;
  }

  // ======================= rooms (HTL-03, HTL-05, HTL-06) =======================

  // GET /api/hotels/:id/rooms - the moderator's list of all rooms (incl. deactivated)
  async listRooms(hotelId: string, user: UserDocument) {
    const hotel = await this.getOwnedHotel(hotelId, user);
    return this.roomModel.find({ hotel: hotel._id }).sort('name');
  }

  // POST /api/hotels/:id/rooms (HTL-03)
  async addRoom(hotelId: string, dto: CreateRoomDto, user: UserDocument) {
    const hotel = await this.getOwnedHotel(hotelId, user);
    try {
      return await this.roomModel.create({ ...dto, hotel: hotel._id });
    } catch (err: any) {
      if (err?.code === 11000) throw new ConflictException(`Room "${dto.name}" already exists in this hotel`);
      throw err;
    }
  }

  // PATCH /api/hotels/:id/rooms/:roomId (HTL-05, HTL-06)
  // Price changes do not touch existing reservations: they store their own copy of the price.
  async updateRoom(hotelId: string, roomId: string, dto: UpdateRoomDto, user: UserDocument) {
    const { room } = await this.getOwnedRoom(hotelId, roomId, user);
    if (dto.isActive === false && room.isActive && (await this.hasReservedNights(room._id, todayUtc()))) {
      throw new ConflictException('This room has upcoming reservations and cannot be deactivated (HTL-06)');
    }
    Object.assign(room, dto);
    return room.save();
  }

  // DELETE /api/hotels/:id/rooms/:roomId (HTL-06): only rooms that were NEVER reserved
  async deleteRoom(hotelId: string, roomId: string, user: UserDocument) {
    const { room } = await this.getOwnedRoom(hotelId, roomId, user);
    const everReserved = await this.bookingModel.exists({ 'rooms.room': room._id });
    if (everReserved) {
      throw new ConflictException(
        'This room has been reserved before and cannot be deleted. Deactivate it instead (PATCH isActive: false)',
      );
    }
    await this.roomNightModel.deleteMany({ room: room._id }); // only blocked nights can exist here
    await room.deleteOne();
    return { deleted: true, roomId: room._id };
  }

  // ======================= availability (HTL-04, HTL-05, HTL-06, HTL-08) =======================

  // POST /api/hotels/:id/rooms/:roomId/availability (HTL-04): add a non-overlapping bookable range
  async addAvailability(hotelId: string, roomId: string, dto: AddAvailabilityDto, user: UserDocument) {
    const { room } = await this.getOwnedRoom(hotelId, roomId, user);
    const { from, to } = this.parseRange(dto.from, dto.to);
    if (to < todayUtc()) throw new BadRequestException('This range is completely in the past');
    const overlaps = room.availability.some((r) => from <= r.to && to >= r.from);
    if (overlaps) throw new ConflictException('This range overlaps an existing bookable range (HTL-04)');
    room.availability = [...room.availability, { from, to }].sort((a, b) => a.from.getTime() - b.from.getTime());
    return room.save();
  }

  // PATCH /api/hotels/:id/rooms/:roomId/availability (HTL-05, HTL-06)
  async changeAvailability(hotelId: string, roomId: string, dto: ChangeAvailabilityDto, user: UserDocument) {
    const { hotel, room } = await this.getOwnedRoom(hotelId, roomId, user);
    const { from, to } = this.parseRange(dto.from, dto.to);
    const range = { $gte: from, $lte: to };

    if (dto.action === AvailabilityAction.BLOCK) {
      const nights = eachNight(from, addDays(to, 1));
      try {
        // Transaction: either every night is blocked, or nothing changes
        await this.inTransaction(async (session) => {
          const reserved = await this.roomNightModel
            .exists({ room: room._id, date: range, booking: { $ne: null } })
            .session(session);
          if (reserved) {
            throw new ConflictException('These dates overlap a confirmed or pending reservation (HTL-06)');
          }
          await this.roomNightModel.deleteMany({ room: room._id, date: range, blocked: true }, { session });
          await this.roomNightModel.insertMany(
            nights.map((date) => ({ room: room._id, hotel: hotel._id, date, booking: null, blocked: true })),
            { session },
          );
        });
      } catch (err: any) {
        // A booking took one of these nights at the same moment -> unique index -> rolled back
        if (err?.code === 11000) {
          throw new ConflictException('A reservation was made for these dates at the same moment; nothing was blocked');
        }
        throw err;
      }
      return { action: dto.action, roomId: room._id, from, to, nightsBlocked: nights.length };
    }

    if (dto.action === AvailabilityAction.UNBLOCK) {
      // Deletes ONLY blocked nights, never booked ones
      const result = await this.roomNightModel.deleteMany({ room: room._id, date: range, blocked: true, booking: null });
      return { action: dto.action, roomId: room._id, from, to, nightsUnblocked: result.deletedCount };
    }

    // REMOVE_RANGE (HTL-05): availability cannot be removed for dates with reservations
    if (await this.hasReservedNights(room._id, from, to)) {
      throw new ConflictException('These dates have reservations; their availability cannot be removed (HTL-05)');
    }
    room.availability = subtractRange(room.availability, from, to);
    return room.save();
  }

  // GET /api/hotels/:id/availability?from&to (HTL-08): per-room, per-day calendar
  async calendar(hotelId: string, query: CalendarQueryDto, user: UserDocument) {
    const hotel = await this.getOwnedHotel(hotelId, user);
    const { from, to } = this.parseRange(query.from, query.to);
    const days = eachNight(from, addDays(to, 1));
    if (days.length > MAX_CALENDAR_DAYS) {
      throw new BadRequestException(`The calendar can show at most ${MAX_CALENDAR_DAYS} days`);
    }

    const [rooms, nights] = await Promise.all([
      this.roomModel.find({ hotel: hotel._id }).sort('name').lean(),
      this.roomNightModel.find({ hotel: hotel._id, date: { $gte: from, $lte: to } }).lean(),
    ]);
    const bookingIds = [...new Set(nights.filter((n) => n.booking).map((n) => n.booking!.toString()))];
    const bookings = await this.bookingModel.find({ _id: { $in: bookingIds } }).select('reference status').lean();
    const bookingById = new Map(bookings.map((b) => [b._id.toString(), b]));
    const nightByKey = new Map(nights.map((n) => [`${n.room.toString()}|${n.date.toISOString()}`, n]));

    return {
      hotelId: hotel._id,
      from: query.from,
      to: query.to,
      rooms: rooms.map((room) => ({
        roomId: room._id,
        name: room.name,
        type: room.type,
        isActive: room.isActive,
        days: days.map((day) => {
          const date = day.toISOString().slice(0, 10);
          const night = nightByKey.get(`${room._id.toString()}|${day.toISOString()}`);
          if (night?.booking) {
            const booking = bookingById.get(night.booking.toString());
            return { date, status: 'booked', reference: booking?.reference ?? null, bookingStatus: booking?.status ?? null };
          }
          if (night?.blocked) return { date, status: 'blocked' };
          const bookable = room.isActive && coversStay(room.availability, day, addDays(day, 1));
          return { date, status: bookable ? 'available' : 'unavailable' };
        }),
      })),
    };
  }

  // GET /api/hotels/:id/reservations (HTL-22): the moderator's reservations, filtered + paginated
  async reservations(hotelId: string, query: HotelReservationsQueryDto, user: UserDocument) {
    const hotel = await this.getOwnedHotel(hotelId, user);
    const filter: Record<string, any> = { hotel: hotel._id };
    if (query.status) filter.status = query.status;
    if (query.from || query.to) {
      filter.checkIn = {};
      if (query.from) filter.checkIn.$gte = parseDay(query.from);
      if (query.to) filter.checkIn.$lte = parseDay(query.to);
    }
    return paginate(this.bookingModel, filter, {
      page: query.page,
      limit: query.limit,
      sort: '-checkIn',
      populate: { path: 'user', select: 'name email' },
    });
  }

  // ======================= search (HTL-11, HTL-12, HTL-15) =======================

  // A room is FREE for a stay when: it is active, every night is inside a bookable range,
  // and NO RoomNight (booked, held or blocked) exists for it in [checkIn, checkOut).
  async freeRoomsByHotel(hotelIds: Types.ObjectId[], checkIn: Date, checkOut: Date) {
    const takenRoomIds = await this.roomNightModel.distinct('room', {
      hotel: { $in: hotelIds },
      date: { $gte: checkIn, $lt: checkOut },
    });
    const rooms = await this.roomModel
      .find({ hotel: { $in: hotelIds }, isActive: true, _id: { $nin: takenRoomIds } })
      .lean();
    const byHotel = new Map<string, typeof rooms>();
    for (const room of rooms) {
      if (!coversStay(room.availability, checkIn, checkOut)) continue;
      const key = room.hotel.toString();
      byHotel.set(key, [...(byHotel.get(key) ?? []), room]);
    }
    return byHotel;
  }

  // GET /api/hotels/search - public. Exported contract for Person 4 (ITN-25): HotelsService.search(dto)
  async search(dto: SearchHotelsDto) {
    if (!dto.city && !dto.country) throw new BadRequestException('Give a city or a country');
    if (dto.minPrice !== undefined && dto.maxPrice !== undefined && dto.minPrice > dto.maxPrice) {
      throw new BadRequestException('minPrice cannot be greater than maxPrice');
    }
    const checkIn = parseDay(dto.checkIn);
    const checkOut = parseDay(dto.checkOut);
    const nights = validateStay(checkIn, checkOut);
    const roomsWanted = dto.rooms ?? 1;

    // Only active hotels (ACC-15) in that city/country, plus the optional filters
    const hotelFilter: Record<string, any> = { isActive: true };
    if (dto.city) hotelFilter.cityId = dto.city;
    if (dto.country) hotelFilter.countryCode = dto.country.toUpperCase();
    if (dto.stars) hotelFilter.stars = dto.stars;
    if (dto.amenities?.length) hotelFilter.amenities = { $all: dto.amenities };
    // HTL-12: unrated hotels (averageRating null) never match a rating filter
    if (dto.minRating !== undefined) hotelFilter.averageRating = { $gte: dto.minRating };
    const hotels = await this.hotelModel.find(hotelFilter).lean();

    const freeByHotel = await this.freeRoomsByHotel(hotels.map((h) => h._id), checkIn, checkOut);

    const results = hotels.flatMap((hotel) => {
      const free = freeByHotel.get(hotel._id.toString()) ?? [];
      if (!canHostGuests(free, roomsWanted, dto.guests)) return [];
      // HTL-12: the hotel's price = the price of its cheapest qualifying (free) room
      const lowest = Math.min(...free.map((r) => r.pricePerNight));
      if (dto.minPrice !== undefined && lowest < dto.minPrice) return [];
      if (dto.maxPrice !== undefined && lowest > dto.maxPrice) return [];
      return [
        {
          id: hotel._id,
          name: hotel.name,
          cityId: hotel.cityId,
          countryCode: hotel.countryCode,
          address: hotel.address,
          stars: hotel.stars,
          amenities: hotel.amenities,
          image: hotel.images[0]?.url ?? null,
          averageRating: hotel.averageRating,
          reviewCount: hotel.reviewCount,
          freeRooms: free.length,
          nights,
          lowestPricePerNight: lowest,
          lowestTotalForStay: money(lowest * nights),
          currency: PLATFORM_CURRENCY,
        },
      ];
    });

    // HTL-12: sort by price, rating or stars; unrated hotels always go last when sorting by rating
    const direction = dto.order === 'desc' ? -1 : 1;
    const sortBy = dto.sortBy ?? 'price';
    results.sort((a, b) => {
      if (sortBy === 'rating') {
        if (a.averageRating === null) return b.averageRating === null ? 0 : 1;
        if (b.averageRating === null) return -1;
        return (a.averageRating - b.averageRating) * direction;
      }
      const value = (r: (typeof results)[number]) => (sortBy === 'stars' ? r.stars : r.lowestPricePerNight);
      return (value(a) - value(b)) * direction;
    });

    // GEN-05 pagination, same shape as the team's paginate helper
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 10;
    const total = results.length;
    return {
      items: results.slice((page - 1) * limit, page * limit),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      message: total === 0 ? 'No hotels found' : undefined,
    };
  }

  // GET /api/hotels/:id/rooms/available (HTL-15) - public
  async availableRooms(hotelId: string, query: AvailableRoomsQueryDto) {
    const hotel = await this.findHotelOr404(hotelId);
    if (!hotel.isActive) throw new NotFoundException('Hotel not found');
    const checkIn = parseDay(query.checkIn);
    const checkOut = parseDay(query.checkOut);
    const nights = validateStay(checkIn, checkOut);
    const free = (await this.freeRoomsByHotel([hotel._id], checkIn, checkOut)).get(hotel._id.toString()) ?? [];
    return {
      hotelId: hotel._id,
      checkIn: query.checkIn,
      checkOut: query.checkOut,
      nights,
      currency: PLATFORM_CURRENCY,
      rooms: free
        .sort((a, b) => a.pricePerNight - b.pricePerNight)
        .map((r) => ({
          roomId: r._id,
          name: r.name,
          type: r.type,
          beds: r.beds,
          maxOccupancy: r.maxOccupancy,
          amenities: r.amenities,
          pricePerNight: r.pricePerNight,
          totalStayPrice: money(r.pricePerNight * nights),
        })),
    };
  }
}
