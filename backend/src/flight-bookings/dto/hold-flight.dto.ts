import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsMongoId, IsOptional, Max, Min, ValidateIf } from 'class-validator';

// Body for POST /api/flight-bookings/hold (FLT-22)
export class HoldFlightDto {
  @ApiProperty({ description: 'Outbound flight id' })
  @IsMongoId()
  outboundFlightId!: string;

  @ApiProperty({ description: 'Cabin id on the outbound flight' })
  @IsMongoId()
  outboundCabinId!: string;

  @ApiPropertyOptional({ description: 'Return flight id (round trip only)' })
  @IsOptional()
  @IsMongoId()
  returnFlightId?: string;

  @ApiPropertyOptional({ description: 'Cabin id on the return flight (required with returnFlightId)' })
  @ValidateIf((o: HoldFlightDto) => o.returnFlightId !== undefined)
  @IsMongoId()
  returnCabinId?: string;

  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(9)
  adults!: number;

  @ApiPropertyOptional({ example: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(9)
  children?: number = 0;

  @ApiPropertyOptional({ example: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(9)
  infants?: number = 0;
}
