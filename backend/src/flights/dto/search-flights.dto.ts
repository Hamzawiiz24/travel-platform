import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsNumber, IsOptional, Matches, Max, Min } from 'class-validator';
import { CabinClass } from '../schemas/flight.schema';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const IATA = /^[A-Za-z]{3}$/;

// Query for GET /api/flights/search (FLT-11, FLT-12, FLT-15)
// Query values arrive as text, so @Type(() => Number) turns "2" into 2.
export class SearchFlightsDto {
  @ApiProperty({ example: 'DXB', description: 'Departure airport IATA code' })
  @Matches(IATA, { message: 'from must be a 3-letter IATA code' })
  from!: string;

  @ApiProperty({ example: 'CAI', description: 'Arrival airport IATA code' })
  @Matches(IATA, { message: 'to must be a 3-letter IATA code' })
  to!: string;

  @ApiProperty({ example: '2026-12-20', description: 'Local date at the departure airport' })
  @Matches(DATE, { message: 'departureDate must look like 2026-12-20' })
  departureDate!: string;

  @ApiPropertyOptional({ example: '2026-12-27', description: 'Set it for a round trip' })
  @IsOptional()
  @Matches(DATE, { message: 'returnDate must look like 2026-12-27' })
  returnDate?: string;

  @ApiPropertyOptional({ example: 1, default: 1, description: 'Age 12+' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(9)
  adults?: number = 1;

  @ApiPropertyOptional({ example: 0, default: 0, description: 'Age 2-11' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(9)
  children?: number = 0;

  @ApiPropertyOptional({ example: 0, default: 0, description: 'Under 2, no seat' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(9)
  infants?: number = 0;

  @ApiPropertyOptional({ enum: CabinClass })
  @IsOptional()
  @IsEnum(CabinClass)
  cabinClass?: CabinClass;

  @ApiPropertyOptional({ example: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @ApiPropertyOptional({ example: 1000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @ApiPropertyOptional({ example: 'EK', description: 'Airline code filter' })
  @IsOptional()
  @Matches(/^[A-Za-z0-9]{2,3}$/, { message: 'airline must be an airline code like EK' })
  airline?: string;

  @ApiPropertyOptional({ enum: ['price', 'duration', 'departureTime'], default: 'departureTime' })
  @IsOptional()
  @IsIn(['price', 'duration', 'departureTime'])
  sortBy?: 'price' | 'duration' | 'departureTime' = 'departureTime';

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
