import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, Types } from 'mongoose';
import { AdminBookingsQueryDto } from './dto/admin-bookings-query.dto';

@Injectable()
export class AdminBookingsService {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  // ACC-17: admin inspects ALL platform bookings (flights + hotels) in one paginated list
  async list(query: AdminBookingsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const match: Record<string, any> = {};
    if (query.type) match.bookingType = query.type;
    if (query.status) match.status = query.status;
    if (query.userId) match.user = new Types.ObjectId(query.userId);
    if (query.from || query.to) {
      match.createdAt = {};
      if (query.from) match.createdAt.$gte = new Date(query.from);
      if (query.to) match.createdAt.$lte = new Date(query.to);
    }

    const [result] = await this.connection
      .collection('flightbookings')
      .aggregate([
        { $addFields: { bookingType: 'flight' } },
        // combine with hotel bookings into one list
        { $unionWith: { coll: 'hotelbookings', pipeline: [{ $addFields: { bookingType: 'hotel' } }] } },
        { $match: match },
        { $sort: { createdAt: -1 } },
        {
          $facet: {
            items: [
              { $skip: (page - 1) * limit },
              { $limit: limit },
              // show who made the booking (name + email only)
              {
                $lookup: {
                  from: 'users',
                  localField: 'user',
                  foreignField: '_id',
                  as: 'user',
                  pipeline: [{ $project: { name: 1, email: 1 } }],
                },
              },
              { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
            ],
            total: [{ $count: 'count' }],
          },
        },
      ])
      .toArray();

    const total = result?.total?.[0]?.count ?? 0;
    return { items: result?.items ?? [], total, page, limit, totalPages: Math.ceil(total / limit) };
  }
}
