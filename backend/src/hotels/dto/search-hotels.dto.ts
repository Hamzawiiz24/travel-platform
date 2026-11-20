import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { HotelBookingStatus } from '../../hotel-bookings/schemas/hotel-booking.schema';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

// Query for GET /api/hotels/search (HTL-11, HTL-12). Query values arrive as text,
// so @Type(() => Number) turns "2" into 2.
export class SearchHotelsDto {
  @ApiPropertyOptional({ example: 'cairo', description: 'cityId (GET /api/reference/cities). Give city or country.' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({ example: 'EG', description: '2-letter country code' })
  @IsOptional()
  @Matches(/^[A-Za-z]{2}$/, { message: 'country must be a 2-letter code like EG' })
  country?: string;

  @ApiProperty({ example: '2026-12-20' })
  @Matches(DAY, { message: 'checkIn must look like 2026-12-20' })
  checkIn!: string;

  @ApiProperty({ example: '2026-12-23' })
  @Matches(DAY, { message: 'checkOut must look like 2026-12-23' })
  checkOut!: string;

  @ApiProperty({ example: 2 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  guests!: number;

  @ApiPropertyOptional({ example: 1, default: 1, description: 'Number of rooms' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  rooms?: number = 1;

  @ApiPropertyOptional({ example: 50, description: 'Min price per night (cheapest free room)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @ApiPropertyOptional({ example: 500 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @ApiPropertyOptional({ example: 4, description: 'Min average rating 1-5 (unrated hotels are excluded)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(5)
  minRating?: number;

  @ApiPropertyOptional({ example: 4 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  stars?: number;

  @ApiPropertyOptional({ type: String, example: 'wifi,pool', description: 'Comma-separated; hotel must have all' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.split(',').map((s: string) => s.trim()).filter(Boolean) : value,
  )
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  amenities?: string[];

  @ApiPropertyOptional({ enum: ['price', 'rating', 'stars'], default: 'price' })
  @IsOptional()
  @IsIn(['price', 'rating', 'stars'])
  sortBy?: 'price' | 'rating' | 'stars' = 'price';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'asc' })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  order?: 'asc' | 'desc' = 'asc';

  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ example: 10, default: 10, description: 'GEN-05: page size 10' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;
}

// Query for GET /api/hotels/:id/rooms/available (HTL-15)
export class AvailableRoomsQueryDto {
  @ApiProperty({ example: '2026-12-20' })
  @Matches(DAY, { message: 'checkIn must look like 2026-12-20' })
  checkIn!: string;

  @ApiProperty({ example: '2026-12-23' })
  @Matches(DAY, { message: 'checkOut must look like 2026-12-23' })
  checkOut!: string;
}

// Query for GET /api/hotels/:id/reservations (HTL-22)
export class HotelReservationsQueryDto {
  @ApiPropertyOptional({ enum: HotelBookingStatus })
  @IsOptional()
  @IsEnum(HotelBookingStatus)
  status?: HotelBookingStatus;

  @ApiPropertyOptional({ example: '2026-12-01', description: 'Check-in on or after' })
  @IsOptional()
  @Matches(DAY, { message: 'from must look like 2026-12-01' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31', description: 'Check-in on or before' })
  @IsOptional()
  @Matches(DAY, { message: 'to must look like 2026-12-31' })
  to?: string;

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
