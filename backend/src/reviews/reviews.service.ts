import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AccountStatus } from '../common/enums/role.enum';
import { paginate } from '../common/utils/paginate';
import { HotelBooking, HotelBookingDocument, HotelBookingStatus } from '../hotel-bookings/schemas/hotel-booking.schema';
import { Hotel, HotelDocument } from '../hotels/schemas/hotel.schema';
import { todayUtc } from '../hotels/utils/stay-dates.util';
import type { UserDocument } from '../users/schemas/user.schema';
import { CreateReviewDto, HotelReviewsQueryDto, UpdateReviewDto } from './dto/review.dto';
import { Review, ReviewDocument } from './schemas/review.schema';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectModel(Review.name) private readonly reviewModel: Model<ReviewDocument>,
    @InjectModel(HotelBooking.name) private readonly bookingModel: Model<HotelBookingDocument>,
    @InjectModel(Hotel.name) private readonly hotelModel: Model<HotelDocument>,
  ) {}

  // POST /api/hotel-bookings/:id/review (HTL-23)
  // Eligible: MY reservation, and the stay is over (completed, or confirmed with check-out date reached).
  async create(bookingId: string, dto: CreateReviewDto, user: UserDocument) {
    if (!Types.ObjectId.isValid(bookingId)) throw new NotFoundException('Booking not found');
    const booking = await this.bookingModel.findOne({ _id: bookingId, user: user._id });
    if (!booking) throw new NotFoundException('Booking not found');

    const stayFinished =
      booking.status === HotelBookingStatus.COMPLETED ||
      (booking.status === HotelBookingStatus.CONFIRMED && booking.checkOut <= todayUtc());
    if (!stayFinished) {
      throw new BadRequestException('You can review a stay only after its check-out date (HTL-23)');
    }

    let review: ReviewDocument;
    try {
      review = await this.reviewModel.create({
        booking: booking._id,
        user: user._id,
        hotel: booking.hotel,
        rating: dto.rating,
        comment: dto.comment ?? '',
      });
    } catch (err: any) {
      // unique index on "booking": one review per stay, regardless of the number of rooms
      if (err?.code === 11000) {
        throw new ConflictException('You have already reviewed this stay; edit your review instead');
      }
      throw err;
    }
    await this.recalculateHotelRating(booking.hotel);
    return review;
  }

  // Only the author may edit or delete a review
  private async getAuthoredReview(id: string, user: UserDocument) {
    if (!Types.ObjectId.isValid(id)) throw new NotFoundException('Review not found');
    const review = await this.reviewModel.findById(id);
    if (!review) throw new NotFoundException('Review not found');
    if (!review.user.equals(user._id)) {
      throw new ForbiddenException('You can only change your own review');
    }
    return review;
  }

  // PATCH /api/reviews/:id (HTL-23)
  async update(id: string, dto: UpdateReviewDto, user: UserDocument) {
    const review = await this.getAuthoredReview(id, user);
    if (dto.rating !== undefined) review.rating = dto.rating;
    if (dto.comment !== undefined) review.comment = dto.comment;
    await review.save();
    await this.recalculateHotelRating(review.hotel);
    return review;
  }

  // DELETE /api/reviews/:id (HTL-23)
  async remove(id: string, user: UserDocument) {
    const review = await this.getAuthoredReview(id, user);
    await review.deleteOne();
    await this.recalculateHotelRating(review.hotel);
    return { deleted: true, reviewId: review._id };
  }

  // GET /api/hotels/:id/reviews (HTL-24) - public, paginated, hidden reviews excluded
  async listForHotel(hotelId: string, query: HotelReviewsQueryDto) {
    if (!Types.ObjectId.isValid(hotelId)) throw new NotFoundException('Hotel not found');
    const hotel = await this.hotelModel.findById(hotelId).select('isActive averageRating reviewCount');
    if (!hotel || !hotel.isActive) throw new NotFoundException('Hotel not found');

    const sort = query.sort === 'highest' ? { rating: -1, createdAt: -1 } : { createdAt: -1 };
    const result = await paginate(
      this.reviewModel,
      { hotel: hotel._id, isHidden: false },
      { page: query.page, limit: query.limit, sort, populate: { path: 'user', select: 'name status' } },
    );
    return {
      averageRating: hotel.averageRating,
      reviewCount: hotel.reviewCount,
      ...result,
      items: result.items.map((r: any) => ({
        id: r._id,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        // ACC-12: reviews of deactivated accounts are shown as "Deleted user"
        author: !r.user || r.user.status === AccountStatus.DEACTIVATED ? 'Deleted user' : r.user.name,
      })),
    };
  }

  // HTL-23 / HTL-24: average + count over NON-hidden reviews, saved on the hotel.
  // Public so Person 4's moderation (GEN-10) can call it after hiding a review.
  async recalculateHotelRating(hotelId: Types.ObjectId) {
    const [stats] = await this.reviewModel.aggregate([
      { $match: { hotel: new Types.ObjectId(hotelId.toString()), isHidden: false } },
      { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    await this.hotelModel.updateOne(
      { _id: hotelId },
      {
        $set: {
          averageRating: stats ? Math.round(stats.average * 10) / 10 : null, // null = not rated (HTL-12)
          reviewCount: stats?.count ?? 0,
        },
      },
    );
  }
}
