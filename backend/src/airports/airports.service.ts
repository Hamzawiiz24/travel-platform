import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Airport, AirportDocument } from '../reference-data/schemas/airport.schema';
import { ListAirportsDto } from './list-airports.dto';

// Escape regex special characters so user text is matched literally (no regex injection)
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

@Injectable()
export class AirportsService {
  constructor(@InjectModel(Airport.name) private readonly airportModel: Model<AirportDocument>) {}

  // GET /api/airports (FLT-02) - read-only, public, paginated
  async list(dto: ListAirportsDto) {
    const filter: Record<string, unknown> = {};
    if (dto.search) {
      const rx = new RegExp(escapeRegex(dto.search.trim()), 'i');
      filter.$or = [{ iataCode: rx }, { name: rx }, { cityId: rx }, { countryCode: rx }];
    }
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 10;
    const [total, items] = await Promise.all([
      this.airportModel.countDocuments(filter),
      this.airportModel
        .find(filter)
        .sort({ iataCode: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select('iataCode name cityId countryCode timezone')
        .lean(),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }
}
