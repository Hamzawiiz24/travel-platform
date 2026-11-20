import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import type { UserDocument } from '../users/schemas/user.schema';
import { CreateReviewDto, HotelReviewsQueryDto, UpdateReviewDto } from './dto/review.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('Hotel Reviews')
@Controller() // full paths below: /api/hotels/..., /api/hotel-bookings/..., /api/reviews/...
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get('hotels/:id/reviews')
  @ApiOperation({ summary: 'HTL-24 Reviews of a hotel (public, newest first or highest rating)' })
  list(@Param('id') id: string, @Query() query: HotelReviewsQueryDto) {
    return this.reviewsService.listForHotel(id, query);
  }

  @Post('hotel-bookings/:id/review')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.USER)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'HTL-23 Rate and review my completed stay (one per reservation)' })
  create(@Param('id') id: string, @Body() dto: CreateReviewDto, @CurrentUser() user: UserDocument) {
    return this.reviewsService.create(id, dto, user);
  }

  @Patch('reviews/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.USER)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'HTL-23 Edit my review' })
  update(@Param('id') id: string, @Body() dto: UpdateReviewDto, @CurrentUser() user: UserDocument) {
    return this.reviewsService.update(id, dto, user);
  }

  @Delete('reviews/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.USER)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'HTL-23 Delete my review' })
  remove(@Param('id') id: string, @CurrentUser() user: UserDocument) {
    return this.reviewsService.remove(id, user);
  }
}
