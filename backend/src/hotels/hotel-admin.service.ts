import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { paginate } from '../common/utils/paginate';
import { AdminHotelsQueryDto } from './dto/admin-hotels-query.dto';
import { Hotel, HotelDocument } from './schemas/hotel.schema';

// Escape regex special characters so search text is matched literally
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

@Injectable()
export class HotelAdminService {
  constructor(@InjectModel(Hotel.name) private readonly hotelModel: Model<HotelDocument>) {}

  // GET /api/hotels (ACC-13, ACC-15): ALL hotels incl. deactivated, so the admin can
  // pick a hotel for a new moderator and see each provider's status. Paginated (GEN-05).
  async list(query: AdminHotelsQueryDto) {
    const filter: Record<string, any> = {};
    if (query.search) {
      const rx = new RegExp(escapeRegex(query.search.trim()), 'i');
      filter.$or = [{ name: rx }, { cityId: rx }, { countryCode: rx }];
    }
    if (query.isActive !== undefined) filter.isActive = query.isActive;
    return paginate(this.hotelModel, filter, { page: query.page, limit: query.limit, sort: 'name' });
  }
}
