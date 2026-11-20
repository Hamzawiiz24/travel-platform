import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { parseObjectId } from '../common/utils/object-id';
import { FxService } from '../fx/fx.service';
import { MAX_IMAGES } from '../media/image-file.schema';
import { deleteImageFile, toImageRecord } from '../media/image-upload';
import { Attraction, AttractionDocument } from '../reference-data/schemas/attraction.schema';
import type { UserDocument } from '../users/schemas/user.schema';
import {
  CreateActivityDto,
  CreateBudgetDto,
  CreateTransportCostDto,
  UpdateActivityDto,
  UpdateBudgetDto,
  UpdateTransportCostDto,
} from './dto/items.dto';
import { ItinerariesService } from './itineraries.service';
import { Activity, ActivityDocument } from './schemas/activity.schema';
import { BudgetEntry, BudgetEntryDocument } from './schemas/budget-entry.schema';
import { ItineraryDocument } from './schemas/itinerary.schema';
import { TransportCost, TransportCostDocument } from './schemas/transport-cost.schema';

@Injectable()
export class ItineraryItemsService {
  constructor(
    @InjectModel(Activity.name) private readonly activityModel: Model<ActivityDocument>,
    @InjectModel(BudgetEntry.name) private readonly budgetModel: Model<BudgetEntryDocument>,
    @InjectModel(TransportCost.name) private readonly transportModel: Model<TransportCostDocument>,
    @InjectModel(Attraction.name) private readonly attractionModel: Model<AttractionDocument>,
    private readonly itineraries: ItinerariesService,
    private readonly fx: FxService,
  ) {}

  /** ITN-03: "most recently updated first" also counts changes to activities, budgets and transport */
  private async touch(itinerary: ItineraryDocument) {
    itinerary.set('updatedAt', new Date());
    await itinerary.save();
  }

  // =================== Activities (ITN-10) ===================

  /** Ownership through the parent itinerary: 404 if the activity is not in one of MY itineraries */
  private async getOwnedActivity(id: string, userId: Types.ObjectId) {
    const activity = await this.activityModel.findById(parseObjectId(id, 'Activity'));
    if (!activity) throw new NotFoundException('Activity not found');
    const itinerary = await this.itineraries.getOwnedOrFail(activity.itinerary, userId);
    return { activity, itinerary };
  }

  /** Optional official attraction; it must be in the same city as the day */
  private async resolveAttraction(attractionId: string | null | undefined, cityId: string) {
    if (!attractionId) return null;
    const attraction = await this.attractionModel.findOne({ attractionId: attractionId.trim() });
    if (!attraction) throw new BadRequestException(`Unknown attraction "${attractionId}" (see GET /api/reference/attractions)`);
    if (attraction.cityId !== cityId) throw new BadRequestException('This attraction is not in the city of this day');
    return attraction._id;
  }

  /** A cost needs a currency: the one sent, or the user's preferred currency */
  private async costCurrency(cost: number | null | undefined, currency: string | null | undefined, user: UserDocument) {
    if (cost == null) return null;
    return this.fx.assertSupportedCurrency(currency ?? user.preferences?.currency ?? 'USD');
  }

  async createActivity(itineraryId: string, dayId: string, user: UserDocument, dto: CreateActivityDto) {
    const itinerary = await this.itineraries.getOwnedOrFail(itineraryId, user._id);
    const day = this.itineraries.getDayOrFail(itinerary, dayId);
    const activity = await this.activityModel.create({
      itinerary: itinerary._id,
      dayId: day._id,
      name: dto.name,
      description: dto.description ?? '',
      time: dto.time ?? null,
      cost: dto.cost ?? null,
      currency: await this.costCurrency(dto.cost, dto.currency, user),
      attraction: await this.resolveAttraction(dto.attractionId, day.cityId),
    });
    await this.touch(itinerary);
    return activity;
  }

  async updateActivity(id: string, user: UserDocument, dto: UpdateActivityDto) {
    const { activity, itinerary } = await this.getOwnedActivity(id, user._id);
    const day = this.itineraries.getDayOrFail(itinerary, activity.dayId);
    if (dto.name !== undefined) activity.name = dto.name;
    if (dto.description !== undefined) activity.description = dto.description;
    if (dto.time !== undefined) activity.time = dto.time ?? null;
    if (dto.cost !== undefined || dto.currency !== undefined) {
      const cost = dto.cost !== undefined ? dto.cost : activity.cost;
      activity.cost = cost ?? null;
      activity.currency = await this.costCurrency(cost, dto.currency ?? activity.currency, user);
    }
    if (dto.attractionId !== undefined) activity.attraction = await this.resolveAttraction(dto.attractionId, day.cityId);
    await activity.save();
    await this.touch(itinerary);
    return activity;
  }

  async deleteActivity(id: string, userId: Types.ObjectId) {
    const { activity, itinerary } = await this.getOwnedActivity(id, userId);
    await Promise.all(activity.images.map((image) => deleteImageFile(image.filename)));
    await activity.deleteOne();
    await this.touch(itinerary);
    return { deleted: true };
  }

  // =================== Activity images (ITN-12, GEN-08) ===================

  async addActivityImage(id: string, userId: Types.ObjectId, file: Express.Multer.File | undefined) {
    try {
      const { activity, itinerary } = await this.getOwnedActivity(id, userId);
      if (activity.images.length >= MAX_IMAGES) {
        throw new BadRequestException(`An activity can have at most ${MAX_IMAGES} images`);
      }
      activity.images.push(await toImageRecord(file));
      await activity.save();
      await this.touch(itinerary);
      return activity;
    } catch (error) {
      // Never keep a file on disk for a rejected upload
      if (file) await deleteImageFile(file.filename);
      throw error;
    }
  }

  async removeActivityImage(id: string, imageId: string, userId: Types.ObjectId) {
    const { activity, itinerary } = await this.getOwnedActivity(id, userId);
    const image = /^[a-fA-F0-9]{24}$/.test(imageId) ? activity.images.id(imageId) : null;
    if (!image) throw new NotFoundException('Image not found');
    const filename = image.filename;
    activity.images.pull(image._id);
    await activity.save();
    await deleteImageFile(filename);
    await this.touch(itinerary);
    return activity;
  }

  // =================== Budget entries (ITN-14) ===================

  private async getOwnedBudget(id: string, userId: Types.ObjectId) {
    const entry = await this.budgetModel.findById(parseObjectId(id, 'Budget entry'));
    if (!entry) throw new NotFoundException('Budget entry not found');
    const itinerary = await this.itineraries.getOwnedOrFail(entry.itinerary, userId);
    return { entry, itinerary };
  }

  async createBudget(itineraryId: string, dayId: string, userId: Types.ObjectId, dto: CreateBudgetDto) {
    const itinerary = await this.itineraries.getOwnedOrFail(itineraryId, userId);
    const day = this.itineraries.getDayOrFail(itinerary, dayId);
    const entry = await this.budgetModel.create({
      itinerary: itinerary._id,
      dayId: day._id,
      category: dto.category,
      description: dto.description ?? '',
      amount: dto.amount,
      currency: await this.fx.assertSupportedCurrency(dto.currency), // invalid code -> 400
    });
    await this.touch(itinerary);
    return entry;
  }

  async updateBudget(id: string, userId: Types.ObjectId, dto: UpdateBudgetDto) {
    const { entry, itinerary } = await this.getOwnedBudget(id, userId);
    if (dto.category !== undefined) entry.category = dto.category;
    if (dto.description !== undefined) entry.description = dto.description;
    if (dto.amount !== undefined) entry.amount = dto.amount;
    if (dto.currency !== undefined) entry.currency = await this.fx.assertSupportedCurrency(dto.currency);
    await entry.save();
    await this.touch(itinerary);
    return entry;
  }

  async deleteBudget(id: string, userId: Types.ObjectId) {
    const { entry, itinerary } = await this.getOwnedBudget(id, userId);
    await entry.deleteOne();
    await this.touch(itinerary);
    return { deleted: true };
  }

  // =================== Transport costs (ITN-16) ===================

  private async getOwnedTransport(id: string, userId: Types.ObjectId) {
    const cost = await this.transportModel.findById(parseObjectId(id, 'Transport cost'));
    if (!cost) throw new NotFoundException('Transport cost not found');
    const itinerary = await this.itineraries.getOwnedOrFail(cost.itinerary, userId);
    return { cost, itinerary };
  }

  async createTransport(itineraryId: string, userId: Types.ObjectId, dto: CreateTransportCostDto) {
    const itinerary = await this.itineraries.getOwnedOrFail(itineraryId, userId);
    const day = this.itineraries.getDayOrFail(itinerary, dto.dayId);
    const [from, to] = await Promise.all([
      this.itineraries.resolveCity(dto.fromCity),
      this.itineraries.resolveCity(dto.toCity),
    ]);
    if (from.cityId === to.cityId) throw new BadRequestException('fromCity and toCity must be different cities');
    const cost = await this.transportModel.create({
      itinerary: itinerary._id,
      dayId: day._id,
      mode: dto.mode,
      fromCity: from._id,
      fromCityId: from.cityId,
      toCity: to._id,
      toCityId: to.cityId,
      amount: dto.amount,
      currency: await this.fx.assertSupportedCurrency(dto.currency),
      notes: dto.notes ?? '',
    });
    await this.touch(itinerary);
    return cost;
  }

  async updateTransport(id: string, userId: Types.ObjectId, dto: UpdateTransportCostDto) {
    const { cost, itinerary } = await this.getOwnedTransport(id, userId);
    if (dto.dayId !== undefined) cost.dayId = this.itineraries.getDayOrFail(itinerary, dto.dayId)._id;
    if (dto.mode !== undefined) cost.mode = dto.mode;
    if (dto.fromCity !== undefined) {
      const from = await this.itineraries.resolveCity(dto.fromCity);
      cost.fromCity = from._id;
      cost.fromCityId = from.cityId;
    }
    if (dto.toCity !== undefined) {
      const to = await this.itineraries.resolveCity(dto.toCity);
      cost.toCity = to._id;
      cost.toCityId = to.cityId;
    }
    if (cost.fromCityId === cost.toCityId) throw new BadRequestException('fromCity and toCity must be different cities');
    if (dto.amount !== undefined) cost.amount = dto.amount;
    if (dto.currency !== undefined) cost.currency = await this.fx.assertSupportedCurrency(dto.currency);
    if (dto.notes !== undefined) cost.notes = dto.notes;
    await cost.save();
    await this.touch(itinerary);
    return cost;
  }

  async deleteTransport(id: string, userId: Types.ObjectId) {
    const { cost, itinerary } = await this.getOwnedTransport(id, userId);
    await cost.deleteOne();
    await this.touch(itinerary);
    return { deleted: true };
  }
}