import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

// Body for POST /api/hotel-bookings/:id/review (HTL-23)
export class CreateReviewDto {
  @ApiProperty({ example: 5, description: 'Rating 1-5' })
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @ApiPropertyOptional({ example: 'Great view and friendly staff.', description: 'Optional, max 1000 characters' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}

// Body for PATCH /api/reviews/:id (HTL-23)
export class UpdateReviewDto extends PartialType(CreateReviewDto) {}

// Query for GET /api/hotels/:id/reviews (HTL-24)
export class HotelReviewsQueryDto {
  @ApiPropertyOptional({ enum: ['newest', 'highest'], default: 'newest' })
  @IsOptional()
  @IsIn(['newest', 'highest'])
  sort?: 'newest' | 'highest' = 'newest';

  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ example: 10, default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;
}
