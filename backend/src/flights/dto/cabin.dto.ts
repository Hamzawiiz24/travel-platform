import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNumber, IsOptional, IsPositive, Min } from 'class-validator';
import { CabinClass } from '../schemas/flight.schema';

// One cabin category of a flight (FLT-04)
export class CabinDto {
  @ApiProperty({ enum: CabinClass, example: CabinClass.ECONOMY })
  @IsEnum(CabinClass)
  class!: CabinClass;

  @ApiProperty({ example: 150, description: 'Whole number > 0' })
  @IsInt()
  @Min(1)
  totalSeats!: number;

  @ApiProperty({ example: 300, description: 'Price per seat (> 0), platform currency' })
  @IsNumber()
  @IsPositive()
  price!: number;

  @ApiProperty({ example: 1, description: 'Free checked bags per passenger' })
  @IsInt()
  @Min(0)
  freeBags!: number;

  @ApiProperty({ example: 23, description: 'Max kg per bag' })
  @IsNumber()
  @IsPositive()
  maxBagWeightKg!: number;
}

// Body for PATCH /api/flights/:id/cabins/:cabinId (FLT-05):
// only price and seat count may change
export class UpdateCabinDto {
  @ApiPropertyOptional({ example: 350 })
  @IsOptional()
  @IsNumber()
  @IsPositive()
  price?: number;

  @ApiPropertyOptional({ example: 160 })
  @IsOptional()
  @IsInt()
  @Min(1)
  totalSeats?: number;
}
