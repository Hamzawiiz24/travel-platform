import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Airline, AirlineDocument } from './schemas/airline.schema';
import { CreateAirlineDto } from './dto/create-airline.dto';
import { UpdateAirlineDto } from './dto/update-airline.dto';
import { ListAirlinesDto } from './dto/list-airlines.dto';
import { BaggagePolicyDto, CancellationPolicyDto } from './dto/airline-policies.dto';
import { UserDocument } from '../users/schemas/user.schema';
import { Role } from '../common/enums/role.enum';
import { AuditService } from '../audit/audit.service';
import { UploadsService } from '../uploads/uploads.service';

@Injectable()
export class AirlinesService {
  constructor(
    @InjectModel(Airline.name)
    private readonly airlineModel: Model<AirlineDocument>,
    private readonly auditService: AuditService,
    private readonly uploadsService: UploadsService,
  ) {}

  // Ownership rule: only the moderator assigned to THIS airline may manage it.
  // Public so FlightsService can reuse it.
  assertOwnsAirline(user: UserDocument, airlineId: Types.ObjectId | string): void {
    const ownsIt =
      user.role === Role.AIRLINE_MODERATOR &&
      user.assignedProvider?.type === 'airline' &&
      user.assignedProvider.id.equals(airlineId);

    if (!ownsIt) {
      throw new ForbiddenException('You can only manage your assigned airline');
    }
  }

  // POST /api/airlines (FLT-01) - admin only (checked by the guard in the controller)
  async create(dto: CreateAirlineDto, admin: UserDocument): Promise<AirlineDocument> {
    const airline = new this.airlineModel(dto);
    await this.saveOrConflict(airline);
    await this.auditService.log(admin._id, 'airline.create', 'airline', airline._id, {
      code: airline.code,
    });
    return airline;
  }

  // GET /api/airlines (ACC-13) - admin only, paginated, INCLUDES inactive airlines
  async list(dto: ListAirlinesDto) {
    const filter: Record<string, unknown> = {};
    if (dto.search) {
      // escape regex characters so the text is matched literally
      const rx = new RegExp(dto.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { code: rx }];
    }
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 10;
    const [total, items] = await Promise.all([
      this.airlineModel.countDocuments(filter),
      this.airlineModel
        .find(filter)
        .sort({ name: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  // GET /api/airlines/:id (FLT-01) - public
  async findById(id: string): Promise<AirlineDocument> {
    // A badly formatted id would crash Mongoose -> answer 404 instead
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('Airline not found');
    }
    const airline = await this.airlineModel.findById(id);
    if (!airline) {
      throw new NotFoundException('Airline not found');
    }
    return airline;
  }

  // PATCH /api/airlines/:id (FLT-01) - assigned moderator only
  async update(id: string, dto: UpdateAirlineDto, user: UserDocument): Promise<AirlineDocument> {
    const airline = await this.findById(id);
    this.assertOwnsAirline(user, airline._id);
    Object.assign(airline, dto);
    return this.saveOrConflict(airline);
  }

  // POST /api/airlines/:id/logo (FLT-01, GEN-08) - one logo per airline, the old file is removed
  async setLogo(id: string, file: Express.Multer.File, user: UserDocument): Promise<AirlineDocument> {
    let airline: AirlineDocument;
    try {
      airline = await this.findById(id);
      this.assertOwnsAirline(user, airline._id);
    } catch (err) {
      // Multer already saved the file: do not keep uploads from people who may not change this airline
      if (file) await this.uploadsService.deleteImage(file.filename).catch(() => undefined);
      throw err;
    }

    // Checks it is a real JPG/PNG (deletes fakes) and gives the public URL
    const { url } = await this.uploadsService.saveImage(file);
    const oldLogo = airline.logo;
    airline.logo = url;
    await airline.save();

    // Remove the previous logo file if it was one we stored in /uploads
    if (oldLogo?.startsWith('/uploads/')) {
      await this.uploadsService.deleteImage(oldLogo.slice('/uploads/'.length)).catch(() => undefined);
    }
    return airline;
  }

  // PUT /api/airlines/:id/baggage-policy (FLT-04, FLT-08)
  async setBaggagePolicy(id: string, dto: BaggagePolicyDto, user: UserDocument): Promise<AirlineDocument> {
    const airline = await this.findById(id);
    this.assertOwnsAirline(user, airline._id);
    airline.baggagePolicy = dto;
    return airline.save();
  }

  // PUT /api/airlines/:id/cancellation-policy (FLT-09)
  async setCancellationPolicy(id: string, dto: CancellationPolicyDto, user: UserDocument): Promise<AirlineDocument> {
    const airline = await this.findById(id);
    this.assertOwnsAirline(user, airline._id);
    airline.cancellationPolicy = {
      // Highest threshold first, so finding the right tier later is simple
      tiers: [...dto.tiers].sort((a, b) => b.daysBeforeDeparture - a.daysBeforeDeparture),
    };
    return airline.save();
  }

  // Turns MongoDB's "duplicate key" error (code 11000) into a clean 409 Conflict
  private async saveOrConflict(airline: AirlineDocument): Promise<AirlineDocument> {
    try {
      return await airline.save();
    } catch (err: any) {
      if (err?.code === 11000) {
        throw new ConflictException(`Airline code '${airline.code}' already exists`);
      }
      throw err;
    }
  }
}