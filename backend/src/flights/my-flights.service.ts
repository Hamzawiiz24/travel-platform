import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Model } from 'mongoose';
import { Flight, FlightDocument, FlightStatus } from './schemas/flight.schema';
import { FlightsService } from './flights.service';
import { ListMyFlightsDto } from './dto/list-my-flights.dto';
import type { UserDocument } from '../users/schemas/user.schema';

// Airline moderator dashboard helpers (FLT-03, FLT-30)
@Injectable()
export class MyFlightsService {
  private readonly logger = new Logger(MyFlightsService.name);

  constructor(
    @InjectModel(Flight.name) private readonly flightModel: Model<FlightDocument>,
    private readonly flightsService: FlightsService,
  ) {}

  // GET /api/flights/mine - all flights of the moderator's airline, newest departure first
  async listMine(user: UserDocument, dto: ListMyFlightsDto) {
    if (user.assignedProvider?.type !== 'airline') {
      throw new ForbiddenException('You are not assigned to an airline');
    }
    const filter: Record<string, unknown> = { airline: user.assignedProvider.id };
    if (dto.status) filter.status = dto.status;

    const page = dto.page ?? 1;
    const limit = dto.limit ?? 10;
    const [total, flights] = await Promise.all([
      this.flightModel.countDocuments(filter),
      this.flightModel
        .find(filter)
        .sort({ departureTime: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('airline')
        .populate('departureAirport')
        .populate('arrivalAirport')
        .lean(),
    ]);
    return {
      items: flights.map((f) => this.flightsService.toView(f)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // FLT-30: Scheduled flights whose departure time has passed become Departed
  @Cron(CronExpression.EVERY_5_MINUTES)
  async markDeparted() {
    const result = await this.flightModel.updateMany(
      { status: FlightStatus.SCHEDULED, departureTime: { $lte: new Date() } },
      { $set: { status: FlightStatus.DEPARTED } },
    );
    if (result.modifiedCount > 0) {
      this.logger.log(`Marked ${result.modifiedCount} flight(s) as departed`);
    }
  }
}