import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AccountStatus } from '../common/enums/role.enum';
import { escapeRegex, parseObjectId } from '../common/utils/object-id';
import { FxService, RatesSnapshot, round2 } from '../fx/fx.service';
import { copyImageFile, deleteImageFile, ImageRecord } from '../media/image-upload';
import { NotificationsService } from '../notifications/notifications.service';
import { City, CityDocument } from '../reference-data/schemas/city.schema';
import { Country, CountryDocument } from '../reference-data/schemas/country.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import {
  AddDayDto,
  CreateItineraryDto,
  ListQueryDto,
  PublicItinerarySearchDto,
  ReorderDaysDto,
  UpdateDayDto,
  UpdateItineraryDto,
} from './dto/itinerary.dto';
import { Activity, ActivityDocument } from './schemas/activity.schema';
import { BudgetCategory, BudgetEntry, BudgetEntryDocument } from './schemas/budget-entry.schema';
import { Itinerary, ItineraryDocument, MAX_ITINERARY_DAYS } from './schemas/itinerary.schema';
import { TransportCost, TransportCostDocument } from './schemas/transport-cost.schema';

const DAY_MS = 24 * 60 * 60 * 1000;

/** "2026-12-20" -> Date at midnight UTC */
export function parseDateOnly(value: string): Date {
  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) throw new BadRequestException('startDate must be a valid date (YYYY-MM-DD)');
  return date;
}

/** COMPUTED date of the day at position `order` (0-based), as "YYYY-MM-DD" - never stored */
export function dayDate(startDate: Date, order: number): string {
  return new Date(startDate.getTime() + order * DAY_MS).toISOString().slice(0, 10);
}

function nextDate(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00.000Z`) + DAY_MS).toISOString().slice(0, 10);
}

interface PlainDay {
  _id: Types.ObjectId;
  order: number;
  city: Types.ObjectId;
  cityId: string;
  notes: string;
}

export interface DayView {
  _id: Types.ObjectId;
  dayNumber: number;
  order: number;
  date: string;
  city: { _id: Types.ObjectId; cityId: string; name: string };
  notes: string;
}

// ITN-09: consecutive days in the same city
export interface CityGroup {
  cityId: string;
  cityName: string;
  firstDayNumber: number;
  lastDayNumber: number;
  startDate: string;
  endDate: string;
  checkOutDate: string; // day after the last day (ITN-25)
  dayCount: number;
  dayIds: Types.ObjectId[];
}

type CategoryTotals = Record<BudgetCategory, number>;
const emptyTotals = (): CategoryTotals => ({
  [BudgetCategory.FOOD]: 0,
  [BudgetCategory.ACCOMMODATION]: 0,
  [BudgetCategory.LOCAL_TRANSPORT]: 0,
  [BudgetCategory.ACTIVITIES]: 0,
});
const roundTotals = (totals: CategoryTotals): CategoryTotals =>
  Object.fromEntries(Object.entries(totals).map(([key, value]) => [key, round2(value)])) as CategoryTotals;

@Injectable()
export class ItinerariesService {
  constructor(
    @InjectModel(Itinerary.name) private readonly itineraryModel: Model<ItineraryDocument>,
    @InjectModel(Activity.name) private readonly activityModel: Model<ActivityDocument>,
    @InjectModel(BudgetEntry.name) private readonly budgetModel: Model<BudgetEntryDocument>,
    @InjectModel(TransportCost.name) private readonly transportModel: Model<TransportCostDocument>,
    @InjectModel(City.name) private readonly cityModel: Model<CityDocument>,
    @InjectModel(Country.name) private readonly countryModel: Model<CountryDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly fx: FxService,
    private readonly notifications: NotificationsService,
  ) {}

  // =================== Shared helpers ===================

  /** ACC-11: loads MY itinerary. 404 if it does not exist OR is not mine (never reveal private ones). */
  async getOwnedOrFail(id: string | Types.ObjectId, userId: Types.ObjectId): Promise<ItineraryDocument> {
    const _id = typeof id === 'string' ? parseObjectId(id, 'Itinerary') : id;
    const itinerary = await this.itineraryModel.findOne({ _id, owner: userId });
    if (!itinerary) throw new NotFoundException('Itinerary not found');
    return itinerary;
  }

  /** 404 if the day is not part of this itinerary */
  getDayOrFail(itinerary: ItineraryDocument, dayId: string | Types.ObjectId) {
    const day = /^[a-fA-F0-9]{24}$/.test(String(dayId)) ? itinerary.days.id(dayId) : null;
    if (!day) throw new NotFoundException('Day not found in this itinerary');
    return day;
  }

  /** GEN-12: a city from the reference list, by its official id (e.g. "cairo") */
  async resolveCity(cityId: string): Promise<CityDocument> {
    const value = cityId.trim();
    const city =
      (await this.cityModel.findOne({ cityId: value })) ??
      (await this.cityModel.findOne({ cityId: { $regex: `^${escapeRegex(value)}$`, $options: 'i' } }));
    if (!city) throw new BadRequestException(`Unknown city "${cityId}" (see GET /api/reference/cities)`);
    return city;
  }

  /** ITN-01: every country must exist in the reference list */
  private async validateCountries(codes: string[]): Promise<string[]> {
    const unique = [...new Set(codes.map((code) => code.trim().toUpperCase()))];
    const found = await this.countryModel.find({ code: { $in: unique } }).select('code');
    const known = new Set(found.map((country) => country.code));
    const unknown = unique.filter((code) => !known.has(code));
    if (unknown.length) {
      throw new BadRequestException(`Unknown country code(s): ${unknown.join(', ')} (see GET /api/reference/countries)`);
    }
    return unique;
  }

  private sortedDays(itinerary: ItineraryDocument): PlainDay[] {
    return [...itinerary.days]
      .sort((a, b) => a.order - b.order)
      .map((day) => ({ _id: day._id, order: day.order, city: day.city, cityId: day.cityId, notes: day.notes }));
  }

  /** Saves the days in this order and renumbers them so that order = index */
  private setDays(itinerary: ItineraryDocument, days: PlainDay[]) {
    itinerary.set(
      'days',
      days.map((day, index) => ({ ...day, order: index })),
    );
  }

  private async loadItems(itineraryId: Types.ObjectId) {
    const [activities, budgetEntries, transportCosts] = await Promise.all([
      this.activityModel.find({ itinerary: itineraryId }).sort({ time: 1, createdAt: 1 }),
      this.budgetModel.find({ itinerary: itineraryId }).sort({ createdAt: 1 }),
      this.transportModel.find({ itinerary: itineraryId }).sort({ createdAt: 1 }),
    ]);
    return { activities, budgetEntries, transportCosts };
  }

  private async deleteActivitiesWithImages(filter: Record<string, unknown>) {
    const activities = await this.activityModel.find(filter).select('images');
    await Promise.all(activities.flatMap((activity) => activity.images.map((image) => deleteImageFile(image.filename))));
    await this.activityModel.deleteMany(filter);
  }

  /** ITN-09: group consecutive days that are in the same city */
  buildCityGroups(days: DayView[]): CityGroup[] {
    const groups: CityGroup[] = [];
    for (const day of days) {
      const last = groups[groups.length - 1];
      if (last && last.cityId === day.city.cityId) {
        last.lastDayNumber = day.dayNumber;
        last.endDate = day.date;
        last.checkOutDate = nextDate(day.date);
        last.dayCount += 1;
        last.dayIds.push(day._id);
      } else {
        groups.push({
          cityId: day.city.cityId,
          cityName: day.city.name,
          firstDayNumber: day.dayNumber,
          lastDayNumber: day.dayNumber,
          startDate: day.date,
          endDate: day.date,
          checkOutDate: nextDate(day.date),
          dayCount: 1,
          dayIds: [day._id],
        });
      }
    }
    return groups;
  }

  /** Every itinerary response goes through here: adds the COMPUTED day numbers, dates, city names and groups */
  async toResponse(itinerary: ItineraryDocument, extra: Record<string, unknown> = {}) {
    const cityIds = [...new Set(itinerary.days.map((day) => day.cityId))];
    const cities = await this.cityModel.find({ cityId: { $in: cityIds } }).select('cityId name');
    const cityNames = new Map(cities.map((city) => [city.cityId, city.name]));

    const days: DayView[] = this.sortedDays(itinerary).map((day, index) => ({
      _id: day._id,
      dayNumber: index + 1,
      order: index,
      date: dayDate(itinerary.startDate, index),
      city: { _id: day.city, cityId: day.cityId, name: cityNames.get(day.cityId) ?? day.cityId },
      notes: day.notes,
    }));

    return {
      _id: itinerary._id,
      owner: itinerary.owner,
      title: itinerary.title,
      description: itinerary.description,
      countries: itinerary.countries,
      startDate: dayDate(itinerary.startDate, 0),
      endDate: days.length ? days[days.length - 1].date : null,
      dayCount: days.length,
      isPublic: itinerary.isPublic,
      isHidden: itinerary.isHidden,
      clonedFrom: itinerary.clonedFrom,
      originalAuthor: itinerary.originalAuthor,
      createdAt: itinerary.createdAt,
      updatedAt: itinerary.updatedAt,
      days,
      cityGroups: this.buildCityGroups(days),
      ...extra,
    };
  }

  // =================== CRUD (ITN-01, ITN-03, ITN-20) ===================

  async create(userId: Types.ObjectId, dto: CreateItineraryDto) {
    const countries = await this.validateCountries(dto.countries);
    const itinerary = await this.itineraryModel.create({
      owner: userId,
      title: dto.title,
      description: dto.description ?? '',
      countries,
      startDate: parseDateOnly(dto.startDate),
      days: [],
    });
    return this.toResponse(itinerary);
  }

  // ITN-03: my itineraries, most recently updated first
  async findMine(userId: Types.ObjectId, query: ListQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const filter = { owner: userId };
    const [docs, total] = await Promise.all([
      this.itineraryModel.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit),
      this.itineraryModel.countDocuments(filter),
    ]);
    const items = docs.map((itinerary) => ({
      _id: itinerary._id,
      title: itinerary.title,
      countries: itinerary.countries,
      startDate: dayDate(itinerary.startDate, 0),
      dayCount: itinerary.days.length,
      isPublic: itinerary.isPublic,
      isHidden: itinerary.isHidden,
      updatedAt: itinerary.updatedAt,
    }));
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  // ITN-03: full details of MY itinerary
  async findOneMine(id: string, userId: Types.ObjectId) {
    const itinerary = await this.getOwnedOrFail(id, userId);
    return this.toResponse(itinerary, await this.loadItems(itinerary._id));
  }

  async update(id: string, userId: Types.ObjectId, dto: UpdateItineraryDto) {
    const itinerary = await this.getOwnedOrFail(id, userId);
    if (dto.title !== undefined) itinerary.title = dto.title;
    if (dto.description !== undefined) itinerary.description = dto.description;
    if (dto.countries !== undefined) itinerary.countries = await this.validateCountries(dto.countries);
    // Changing the start date shifts every day's date automatically (dates are computed)
    if (dto.startDate !== undefined) itinerary.startDate = parseDateOnly(dto.startDate);
    // ITN-20: private = removed from public search immediately
    if (dto.isPublic !== undefined) itinerary.isPublic = dto.isPublic;
    await itinerary.save();
    return this.toResponse(itinerary);
  }

  async remove(id: string, userId: Types.ObjectId) {
    const itinerary = await this.getOwnedOrFail(id, userId);
    await this.deleteWithChildren(itinerary._id);
    return { deleted: true };
  }

  /** Deletes an itinerary and everything inside it. Clones are separate documents, so they stay (ITN-01). */
  async deleteWithChildren(itineraryId: Types.ObjectId) {
    await this.deleteActivitiesWithImages({ itinerary: itineraryId });
    await Promise.all([
      this.budgetModel.deleteMany({ itinerary: itineraryId }),
      this.transportModel.deleteMany({ itinerary: itineraryId }),
      this.itineraryModel.deleteOne({ _id: itineraryId }),
    ]);
  }

  // =================== Days (ITN-05, ITN-07, ITN-08) ===================

  async addDay(id: string, userId: Types.ObjectId, dto: AddDayDto) {
    const itinerary = await this.getOwnedOrFail(id, userId);
    if (itinerary.days.length >= MAX_ITINERARY_DAYS) {
      throw new BadRequestException(`An itinerary can have at most ${MAX_ITINERARY_DAYS} days`);
    }
    const city = await this.resolveCity(dto.city);
    const days = this.sortedDays(itinerary);
    const index = dto.position ? Math.min(dto.position - 1, days.length) : days.length;
    days.splice(index, 0, {
      _id: new Types.ObjectId(),
      order: index,
      city: city._id,
      cityId: city.cityId,
      notes: dto.notes ?? '',
    });
    this.setDays(itinerary, days);
    await itinerary.save();
    return this.toResponse(itinerary);
  }

  async updateDay(id: string, dayId: string, userId: Types.ObjectId, dto: UpdateDayDto) {
    const itinerary = await this.getOwnedOrFail(id, userId);
    const day = this.getDayOrFail(itinerary, dayId);
    if (dto.city !== undefined) {
      const city = await this.resolveCity(dto.city);
      day.city = city._id;
      day.cityId = city.cityId;
    }
    if (dto.notes !== undefined) day.notes = dto.notes;
    await itinerary.save();
    return this.toResponse(itinerary);
  }

  // ITN-07: remove the day and everything on it, then renumber (dates follow automatically)
  async removeDay(id: string, dayId: string, userId: Types.ObjectId) {
    const itinerary = await this.getOwnedOrFail(id, userId);
    const removedId = this.getDayOrFail(itinerary, dayId)._id;
    this.setDays(
      itinerary,
      this.sortedDays(itinerary).filter((day) => !day._id.equals(removedId)),
    );
    await itinerary.save();

    await this.deleteActivitiesWithImages({ itinerary: itinerary._id, dayId: removedId });
    await Promise.all([
      this.budgetModel.deleteMany({ itinerary: itinerary._id, dayId: removedId }),
      this.transportModel.deleteMany({ itinerary: itinerary._id, dayId: removedId }),
    ]);
    return this.toResponse(itinerary);
  }

  // ITN-08: dayIds must be EXACTLY the current days (no missing, extra or duplicate ids)
  async reorderDays(id: string, userId: Types.ObjectId, dto: ReorderDaysDto) {
    const itinerary = await this.getOwnedOrFail(id, userId);
    const current = this.sortedDays(itinerary);
    if (new Set(dto.dayIds).size !== dto.dayIds.length) {
      throw new BadRequestException('dayIds contains duplicate ids');
    }
    if (dto.dayIds.length !== current.length) {
      throw new BadRequestException(`dayIds must contain exactly the ${current.length} current day ids`);
    }
    const byId = new Map(current.map((day) => [String(day._id), day]));
    const reordered = dto.dayIds.map((dayId) => {
      const day = byId.get(dayId.toLowerCase());
      if (!day) throw new BadRequestException(`Unknown day id: ${dayId}`);
      return day;
    });
    this.setDays(itinerary, reordered);
    await itinerary.save();
    return this.toResponse(itinerary);
  }

  // =================== Budget summary (ITN-09, ITN-14, ITN-18) ===================

  async budgetSummary(id: string, user: UserDocument, currency?: string) {
    const itinerary = await this.getOwnedOrFail(id, user._id);
    // ITN-18: default = the user's preferred currency
    const target = await this.fx.assertSupportedCurrency(currency ?? user.preferences?.currency ?? 'USD');
    return this.computeBudget(itinerary, target);
  }

  /** Converts every amount to `currency`; totals by category, by day and by city group, rounded to 2 decimals */
  async computeBudget(itinerary: ItineraryDocument, currency: string) {
    const { activities, budgetEntries, transportCosts } = await this.loadItems(itinerary._id);
    const view = await this.toResponse(itinerary);

    const usedCurrencies = [
      ...budgetEntries.map((entry) => entry.currency),
      ...activities.filter((activity) => activity.cost != null).map((activity) => activity.currency ?? currency),
      ...transportCosts.map((cost) => cost.currency),
    ];
    // Only call the FX service when a conversion is really needed
    const rates: RatesSnapshot | null = usedCurrencies.some((code) => code !== currency) ? await this.fx.getRates() : null;
    const convert = (amount: number, from: string) => (rates ? this.fx.convertWith(rates, amount, from, currency) : amount);

    const perDay = new Map(
      view.days.map((day) => [
        String(day._id),
        { dayId: day._id, dayNumber: day.dayNumber, date: day.date, city: day.city, byCategory: emptyTotals(), intercityTransport: 0, total: 0 },
      ]),
    );
    const byCategory = emptyTotals();
    let transportTotal = 0;

    for (const entry of budgetEntries) {
      const value = convert(entry.amount, entry.currency);
      byCategory[entry.category] += value;
      const day = perDay.get(String(entry.dayId));
      if (day) {
        day.byCategory[entry.category] += value;
        day.total += value;
      }
    }
    // ITN-14: activity costs are counted under "activities"
    for (const activity of activities) {
      if (activity.cost == null) continue;
      const value = convert(activity.cost, activity.currency ?? currency);
      byCategory[BudgetCategory.ACTIVITIES] += value;
      const day = perDay.get(String(activity.dayId));
      if (day) {
        day.byCategory[BudgetCategory.ACTIVITIES] += value;
        day.total += value;
      }
    }
    // ITN-16: intercity transport is a separate total
    for (const cost of transportCosts) {
      const value = convert(cost.amount, cost.currency);
      transportTotal += value;
      const day = perDay.get(String(cost.dayId));
      if (day) {
        day.intercityTransport += value;
        day.total += value;
      }
    }

    const grandTotal = Object.values(byCategory).reduce((sum, value) => sum + value, 0) + transportTotal;
    const days = [...perDay.values()].map((day) => ({
      ...day,
      byCategory: roundTotals(day.byCategory),
      intercityTransport: round2(day.intercityTransport),
      total: round2(day.total),
    }));
    // ITN-09: each city group with its day count and budget subtotal
    const cityGroups = view.cityGroups.map((group) => ({
      ...group,
      subtotal: round2(group.dayIds.reduce((sum, dayId) => sum + (perDay.get(String(dayId))?.total ?? 0), 0)),
    }));

    return {
      itineraryId: itinerary._id,
      currency,
      rateDate: rates?.rateDate ?? null, // ITN-18: show the rate date
      ratesStale: rates?.stale ?? false,
      byCategory: roundTotals(byCategory),
      intercityTransport: round2(transportTotal),
      grandTotal: round2(grandTotal),
      days,
      cityGroups,
    };
  }

  // =================== Public itineraries (ITN-20, ITN-21) ===================

  /** ACC-12: public itineraries of deactivated users are hidden */
  private async deactivatedUserIds(): Promise<Types.ObjectId[]> {
    const users = await this.userModel.find({ status: AccountStatus.DEACTIVATED }).select('_id');
    return users.map((user) => user._id);
  }

  async searchPublic(query: PublicItinerarySearchDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    if (query.minDays != null && query.maxDays != null && query.minDays > query.maxDays) {
      throw new BadRequestException('minDays cannot be greater than maxDays');
    }

    const filter: Record<string, any> = {
      isPublic: true,
      isHidden: false,
      owner: { $nin: await this.deactivatedUserIds() },
    };
    if (query.country) filter.countries = query.country.trim().toUpperCase();
    if (query.city) {
      const value = query.city.trim();
      const cities = await this.cityModel
        .find({ $or: [{ cityId: value }, { name: { $regex: `^${escapeRegex(value)}$`, $options: 'i' } }] })
        .select('cityId');
      filter['days.cityId'] = { $in: cities.map((city) => city.cityId) };
    }
    // ITN-21: keyword matches title, country or city
    if (query.keyword) {
      const pattern = new RegExp(escapeRegex(query.keyword), 'i');
      const [countries, cities] = await Promise.all([
        this.countryModel.find({ $or: [{ name: pattern }, { code: query.keyword.toUpperCase() }] }).select('code'),
        this.cityModel.find({ name: pattern }).select('cityId'),
      ]);
      filter.$or = [
        { title: pattern },
        { countries: { $in: countries.map((country) => country.code) } },
        { 'days.cityId': { $in: cities.map((city) => city.cityId) } },
      ];
    }
    // ITN-21: duration filter (number of days)
    const sizeChecks: Record<string, unknown>[] = [];
    if (query.minDays != null) sizeChecks.push({ $gte: [{ $size: '$days' }, query.minDays] });
    if (query.maxDays != null) sizeChecks.push({ $lte: [{ $size: '$days' }, query.maxDays] });
    if (sizeChecks.length) filter.$expr = { $and: sizeChecks };

    const [docs, total] = await Promise.all([
      this.itineraryModel
        .find(filter)
        .sort({ createdAt: query.sort === 'oldest' ? 1 : -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('owner', 'name')
        .populate('originalAuthor', 'name'),
      this.itineraryModel.countDocuments(filter),
    ]);

    const items = docs.map((itinerary) => ({
      _id: itinerary._id,
      title: itinerary.title,
      countries: itinerary.countries,
      cities: [...new Set(itinerary.days.map((day) => day.cityId))],
      startDate: dayDate(itinerary.startDate, 0),
      dayCount: itinerary.days.length,
      author: itinerary.owner,
      originalAuthor: itinerary.originalAuthor,
      createdAt: itinerary.createdAt,
    }));
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  // ITN-21: read-only public view with author, days, activities and budget
  async findPublic(id: string, currency?: string) {
    const _id = parseObjectId(id, 'Itinerary');
    const itinerary = await this.itineraryModel.findOne({ _id, isPublic: true, isHidden: false });
    if (!itinerary) throw new NotFoundException('Itinerary not found');

    const [owner, originalAuthor] = await Promise.all([
      this.userModel.findById(itinerary.owner).select('name status'),
      itinerary.originalAuthor ? this.userModel.findById(itinerary.originalAuthor).select('name') : null,
    ]);
    if (!owner || owner.status === AccountStatus.DEACTIVATED) throw new NotFoundException('Itinerary not found');

    const items = await this.loadItems(itinerary._id);
    const target = await this.fx.assertSupportedCurrency(currency ?? 'USD');
    let budget: unknown;
    try {
      budget = await this.computeBudget(itinerary, target);
    } catch {
      budget = { error: 'Exchange rates unavailable' };
    }

    return this.toResponse(itinerary, {
      author: { _id: owner._id, name: owner.name },
      originalAuthor: originalAuthor ? { _id: originalAuthor._id, name: originalAuthor.name } : null,
      activities: items.activities,
      transportCosts: items.transportCosts,
      budgetEntries: items.budgetEntries,
      budget,
    });
  }

  // ITN-21: deep, independent, private copy that credits the original author
  async clone(id: string, user: UserDocument) {
    const _id = parseObjectId(id, 'Itinerary');
    const source = await this.itineraryModel.findOne({
      _id,
      $or: [{ isPublic: true, isHidden: false }, { owner: user._id }],
    });
    if (!source) throw new NotFoundException('Itinerary not found');

    // New ids for every day + a map old id -> new id
    const dayIdMap = new Map<string, Types.ObjectId>();
    const days = this.sortedDays(source).map((day, index) => {
      const newId = new Types.ObjectId();
      dayIdMap.set(String(day._id), newId);
      return { ...day, _id: newId, order: index };
    });

    const copy = await this.itineraryModel.create({
      owner: user._id,
      title: source.title,
      description: source.description,
      countries: [...source.countries],
      startDate: source.startDate,
      isPublic: false,
      clonedFrom: source._id,
      originalAuthor: source.originalAuthor ?? source.owner,
      days,
    });

    const { activities, budgetEntries, transportCosts } = await this.loadItems(source._id);
    const activityCopies = await Promise.all(
      activities
        .filter((activity) => dayIdMap.has(String(activity.dayId)))
        .map(async (activity) => {
          const images = (await Promise.all(activity.images.map((image) => copyImageFile(image.filename)))).filter(
            (image): image is ImageRecord => image !== null,
          );
          return {
            itinerary: copy._id,
            dayId: dayIdMap.get(String(activity.dayId)),
            name: activity.name,
            description: activity.description,
            time: activity.time,
            cost: activity.cost,
            currency: activity.currency,
            attraction: activity.attraction,
            images,
          };
        }),
    );
    const budgetCopies = budgetEntries
      .filter((entry) => dayIdMap.has(String(entry.dayId)))
      .map((entry) => ({
        itinerary: copy._id,
        dayId: dayIdMap.get(String(entry.dayId)),
        category: entry.category,
        description: entry.description,
        amount: entry.amount,
        currency: entry.currency,
      }));
    const transportCopies = transportCosts
      .filter((cost) => dayIdMap.has(String(cost.dayId)))
      .map((cost) => ({
        itinerary: copy._id,
        dayId: dayIdMap.get(String(cost.dayId)),
        mode: cost.mode,
        fromCity: cost.fromCity,
        fromCityId: cost.fromCityId,
        toCity: cost.toCity,
        toCityId: cost.toCityId,
        amount: cost.amount,
        currency: cost.currency,
        notes: cost.notes,
      }));

    await Promise.all([
      activityCopies.length ? this.activityModel.insertMany(activityCopies) : null,
      budgetCopies.length ? this.budgetModel.insertMany(budgetCopies) : null,
      transportCopies.length ? this.transportModel.insertMany(transportCopies) : null,
    ]);

    if (!source.owner.equals(user._id)) {
      await this.notifications.notify(
        source.owner,
        'ITINERARY_CLONED',
        `${user.name} cloned your itinerary "${source.title}"`,
        `/itineraries/public/${source._id}`,
      );
    }
    return this.toResponse(copy, await this.loadItems(copy._id));
  }
}
