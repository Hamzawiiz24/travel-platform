import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, TransformFnParams } from 'class-transformer';
import { IsEnum, IsMongoId, IsNumber, IsOptional, IsString, Length, Matches, MaxLength, Min } from 'class-validator';
import { BudgetCategory } from '../schemas/budget-entry.schema';
import { TransportMode } from '../schemas/transport-cost.schema';

const trim = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim() : value);
const upper = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim().toUpperCase() : value);

// ---------- ITN-10: activities ----------
export class CreateActivityDto {
  @ApiProperty({ example: 'Visit the Pyramids of Giza', maxLength: 100 })
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  name!: string;

  @ApiPropertyOptional({ example: 'Go early to avoid the heat' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({ example: '09:30', description: 'Optional time HH:mm (24h). Send null to remove it' })
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'time must be HH:mm (e.g. 09:30)' })
  time?: string | null;

  @ApiPropertyOptional({ example: 20, description: 'Optional cost, counted under "activities" in the budget. null = no cost' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  cost?: number | null;

  @ApiPropertyOptional({ example: 'USD', description: 'Currency of the cost. Default: your preferred currency' })
  @IsOptional()
  @Transform(upper)
  @IsString()
  @Length(3, 3)
  currency?: string;

  @ApiPropertyOptional({ example: 'att-1', description: 'Optional attraction id from GET /api/reference/attractions' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  attractionId?: string | null;
}

export class UpdateActivityDto extends PartialType(CreateActivityDto) {}

// ---------- ITN-14: budget entries ----------
export class CreateBudgetDto {
  @ApiProperty({ enum: BudgetCategory, example: BudgetCategory.FOOD })
  @IsEnum(BudgetCategory)
  category!: BudgetCategory;

  @ApiProperty({ example: 500, minimum: 0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount!: number;

  @ApiProperty({ example: 'EGP', description: 'From GET /api/reference/currencies' })
  @Transform(upper)
  @IsString()
  @Length(3, 3)
  currency!: string;

  @ApiPropertyOptional({ example: 'Lunch and dinner' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string;
}

export class UpdateBudgetDto extends PartialType(CreateBudgetDto) {}

// ---------- ITN-16: intercity transport ----------
export class CreateTransportCostDto {
  @ApiProperty({ description: 'Day of travel: the _id of one of this itinerary\'s days' })
  @IsMongoId()
  dayId!: string;

  @ApiProperty({ enum: TransportMode, example: TransportMode.TRAIN })
  @IsEnum(TransportMode)
  mode!: TransportMode;

  @ApiProperty({ example: 'cairo' })
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  fromCity!: string;

  @ApiProperty({ example: 'luxor' })
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  toCity!: string;

  @ApiProperty({ example: 30, minimum: 0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount!: number;

  @ApiProperty({ example: 'USD' })
  @Transform(upper)
  @IsString()
  @Length(3, 3)
  currency!: string;

  @ApiPropertyOptional({ example: 'Night train' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  notes?: string;
}

export class UpdateTransportCostDto extends PartialType(CreateTransportCostDto) {}
