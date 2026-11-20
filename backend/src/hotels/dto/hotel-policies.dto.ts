import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

// One refund tier (HTL-10): cancel at least X days before check-in -> Y% back
export class HotelTierDto {
  @ApiProperty({ example: 7 })
  @IsInt()
  @Min(0)
  daysBeforeCheckIn!: number;

  @ApiProperty({ example: 80 })
  @IsNumber()
  @Min(0)
  @Max(100)
  refundPercent!: number;
}

// Body for PUT /api/hotels/:id/policies (HTL-09, HTL-10)
export class HotelPoliciesDto {
  @ApiPropertyOptional({ example: '14:00', description: 'HTL-09 standard check-in time' })
  @IsOptional()
  @Matches(HHMM, { message: 'checkInTime must look like 14:00' })
  checkInTime?: string;

  @ApiPropertyOptional({ example: '12:00', description: 'HTL-09 standard check-out time' })
  @IsOptional()
  @Matches(HHMM, { message: 'checkOutTime must look like 12:00' })
  checkOutTime?: string;

  @ApiPropertyOptional({
    type: [HotelTierDto],
    example: [
      { daysBeforeCheckIn: 7, refundPercent: 100 },
      { daysBeforeCheckIn: 2, refundPercent: 50 },
    ],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique((tier: HotelTierDto) => tier.daysBeforeCheckIn, {
    message: 'each daysBeforeCheckIn threshold must be unique',
  })
  @ValidateNested({ each: true })
  @Type(() => HotelTierDto)
  cancellationTiers?: HotelTierDto[];

  @ApiPropertyOptional({ example: 'No pets. No smoking.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  otherRules?: string;
}
