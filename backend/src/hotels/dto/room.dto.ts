import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

// Body for POST /api/hotels/:id/rooms (HTL-03)
export class CreateRoomDto {
  @ApiProperty({ example: '101', description: 'Room number or name, unique within the hotel' })
  @IsString()
  @Length(1, 50)
  name!: string;

  @ApiProperty({ example: 'Double' })
  @IsString()
  @Length(1, 50)
  type!: string;

  @ApiProperty({ example: 2 })
  @IsInt()
  @Min(1)
  @Max(10)
  beds!: number;

  @ApiProperty({ example: 3, description: 'Maximum occupancy (>= 1)' })
  @IsInt()
  @Min(1)
  @Max(20)
  maxOccupancy!: number;

  @ApiProperty({ example: 120, description: 'Price per night (> 0), platform currency' })
  @IsNumber()
  @IsPositive()
  pricePerNight!: number;

  @ApiPropertyOptional({ example: ['tv', 'balcony'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(50, { each: true })
  amenities?: string[];
}

// Body for PATCH /api/hotels/:id/rooms/:roomId (HTL-05, HTL-06)
export class UpdateRoomDto extends PartialType(OmitType(CreateRoomDto, ['name'] as const)) {
  @ApiPropertyOptional({ example: false, description: 'HTL-06: false = deactivate (hidden from search)' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
