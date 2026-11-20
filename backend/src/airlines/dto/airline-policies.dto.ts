import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsNumber,
  IsPositive,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

// Body for PUT /api/airlines/:id/baggage-policy (FLT-08)
export class BaggagePolicyDto {
  @ApiProperty({ example: 25, description: 'Price per extra bag (> 0), platform currency' })
  @IsNumber()
  @IsPositive()
  extraBagPrice!: number;

  @ApiProperty({ example: 2, description: 'Max extra bags per passenger (>= 0)' })
  @IsInt()
  @Min(0)
  maxExtraBagsPerPassenger!: number;
}

// One refund tier: cancel at least X days before departure -> Y% back
export class CancellationTierDto {
  @ApiProperty({ example: 7 })
  @IsInt()
  @Min(0)
  daysBeforeDeparture!: number;

  @ApiProperty({ example: 80 })
  @IsNumber()
  @Min(0)
  @Max(100)
  refundPercent!: number;
}

// Body for PUT /api/airlines/:id/cancellation-policy (FLT-09)
export class CancellationPolicyDto {
  @ApiProperty({
    type: [CancellationTierDto],
    example: [
      { daysBeforeDeparture: 7, refundPercent: 80 },
      { daysBeforeDeparture: 2, refundPercent: 50 },
      { daysBeforeDeparture: 0, refundPercent: 0 },
    ],
  })
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique((tier: CancellationTierDto) => tier.daysBeforeDeparture, {
    message: 'each daysBeforeDeparture threshold must be unique',
  })
  @ValidateNested({ each: true })
  @Type(() => CancellationTierDto)
  tiers!: CancellationTierDto[];
}