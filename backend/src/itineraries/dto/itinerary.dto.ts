import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, TransformFnParams, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { MAX_ITINERARY_DAYS } from '../schemas/itinerary.schema';

const trim = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim() : value);
const upperList = ({ value }: TransformFnParams) =>
  Array.isArray(value) ? value.map((v) => (typeof v === 'string' ? v.trim().toUpperCase() : v)) : value;

// GEN-05: paginated lists, page size 10
export class ListQueryDto {
  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ example: 10, default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

// ITN-01
export class CreateItineraryDto {
  @ApiProperty({ example: 'Two weeks in Egypt', maxLength: 100 })
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  title!: string;

  @ApiPropertyOptional({ example: 'Pyramids, the Nile and the Red Sea' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({ example: ['EG'], type: [String], description: 'Country codes from GET /api/reference/countries' })
  @Transform(upperList)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @Length(2, 3, { each: true })
  countries!: string[];

  @ApiProperty({ example: '2026-12-20', description: 'YYYY-MM-DD' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'startDate must be YYYY-MM-DD' })
  @IsDateString()
  startDate!: string;
}

// ITN-01 + ITN-20
export class UpdateItineraryDto extends PartialType(CreateItineraryDto) {
  @ApiPropertyOptional({ example: true, description: 'ITN-20: true = public, false = private' })
  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}

// ITN-05
export class AddDayDto {
  @ApiProperty({ example: 'cairo', description: 'City id from GET /api/reference/cities' })
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  city!: string;

  @ApiPropertyOptional({ example: 'Arrive, check in, evening walk' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiPropertyOptional({ example: 2, description: 'Insert as this day number (1 = first). Default: at the end' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_ITINERARY_DAYS)
  position?: number;
}

// ITN-05
export class UpdateDayDto {
  @ApiPropertyOptional({ example: 'luxor' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  city?: string;

  @ApiPropertyOptional({ example: 'Valley of the Kings' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

// ITN-08
export class ReorderDaysDto {
  @ApiProperty({ type: [String], description: 'ALL current day ids, in the new order' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_ITINERARY_DAYS)
  @IsMongoId({ each: true })
  dayIds!: string[];
}

// ITN-14 / ITN-18
export class CurrencyQueryDto {
  @ApiPropertyOptional({ example: 'EUR', description: 'Default: your preferred currency (public view: USD)' })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;
}

// ITN-21
export class PublicItinerarySearchDto extends ListQueryDto {
  @ApiPropertyOptional({ example: 'egypt', description: 'Matches title, country or city' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  keyword?: string;

  @ApiPropertyOptional({ example: 'EG' })
  @IsOptional()
  @IsString()
  @Length(2, 3)
  country?: string;

  @ApiPropertyOptional({ example: 'cairo', description: 'City id or exact city name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minDays?: number;

  @ApiPropertyOptional({ example: 14 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxDays?: number;

  @ApiPropertyOptional({ enum: ['newest', 'oldest'], default: 'newest' })
  @IsOptional()
  @IsIn(['newest', 'oldest'])
  sort?: 'newest' | 'oldest';
}
