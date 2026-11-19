import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNumber,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

// Body for PUT /api/airlines/:id/baggage-policy (FLT-04, FLT-08)
export class BaggagePolicyDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(0)
  @Max(10)
  freeCheckedBags!: number;

  @ApiProperty({ example: 23 })
  @IsNumber()
  @Min(1)
  @Max(50)
  maxWeightKg!: number;

  @ApiProperty({ example: 50, description: 'Price per extra bag' })
  @IsNumber()
  @Min(0)
  extraBagPrice!: number;
}

// One refund tier: cancel at least X hours before departure -> get Y% back
export class CancellationTierDto {
  @ApiProperty({ example: 48 })
  @IsInt()
  @Min(0)
  hoursBeforeDeparture!: number;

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
      { hoursBeforeDeparture: 48, refundPercent: 80 },
      { hoursBeforeDeparture: 24, refundPercent: 50 },
      { hoursBeforeDeparture: 0, refundPercent: 0 },
    ],
  })
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CancellationTierDto)
  tiers!: CancellationTierDto[];

  @ApiProperty({ example: 25, description: 'Flat fee subtracted from every refund' })
  @IsNumber()
  @Min(0)
  cancellationFee!: number;
}