import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsIn, IsInt, IsNumber, IsOptional, Matches, Max, Min } from 'class-validator';
import { CabinClass } from '../../flights/schemas/flight.schema';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

// ITN-25: hotels for one city group (reuses HTL-11 / HTL-12 search)
export class ItineraryHotelsQueryDto {
  @ApiPropertyOptional({ example: 1, default: 1, description: 'City group number (1 = first entry of cityGroups)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  group?: number;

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
  rooms?: number;

  @ApiPropertyOptional({ example: 50 })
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

  @ApiPropertyOptional({ example: 4 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(5)
  minRating?: number;

  @ApiPropertyOptional({ enum: ['price', 'rating', 'stars'] })
  @IsOptional()
  @IsIn(['price', 'rating', 'stars'])
  sortBy?: 'price' | 'rating' | 'stars';

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  order?: 'asc' | 'desc';

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

// ITN-26: flights from an origin airport to the city of day 1 (reuses FLT-11 / FLT-12 search)
export class ItineraryFlightsQueryDto {
  @ApiProperty({ example: 'DXB', description: 'Origin airport IATA code' })
  @Matches(/^[A-Za-z]{3}$/, { message: 'from must be a 3-letter IATA code' })
  from!: string;

  @ApiPropertyOptional({ example: true, description: 'Round trip: the return date defaults to the last day' })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  roundTrip?: boolean;

  @ApiPropertyOptional({ example: '2026-12-20', description: 'Default: the itinerary start date' })
  @IsOptional()
  @Matches(DATE, { message: 'departureDate must look like 2026-12-20' })
  departureDate?: string;

  @ApiPropertyOptional({ example: '2026-12-27', description: 'Default (round trip): the last day of the itinerary' })
  @IsOptional()
  @Matches(DATE, { message: 'returnDate must look like 2026-12-27' })
  returnDate?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(9)
  adults?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(9)
  children?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(9)
  infants?: number;

  @ApiPropertyOptional({ enum: CabinClass })
  @IsOptional()
  @IsEnum(CabinClass)
  cabinClass?: CabinClass;

  @ApiPropertyOptional({ enum: ['price', 'duration', 'departureTime'] })
  @IsOptional()
  @IsIn(['price', 'duration', 'departureTime'])
  sortBy?: 'price' | 'duration' | 'departureTime';

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  order?: 'asc' | 'desc';
}
