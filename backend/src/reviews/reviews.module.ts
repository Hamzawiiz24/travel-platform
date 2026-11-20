import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HotelsModule } from '../hotels/hotels.module';
import { ReviewsController } from './reviews.controller';
import { ReviewsService } from './reviews.service';
import { Review, ReviewSchema } from './schemas/review.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Review.name, schema: ReviewSchema }]),
    HotelsModule, // Hotel and HotelBooking models
  ],
  controllers: [ReviewsController],
  providers: [ReviewsService],
  // Person 4's moderation (GEN-10) may hide reviews and then call recalculateHotelRating
  exports: [ReviewsService, MongooseModule],
})
export class ReviewsModule {}
