import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsMongoId,
  IsOptional,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

// One room of the reservation with its guests (HTL-16)
export class BookedRoomDto {
  @ApiProperty({ description: 'Room id (from GET /api/hotels/:id/rooms/available)' })
  @IsMongoId()
  roomId!: string;

  @ApiProperty({ example: 2 })
  @IsInt()
  @Min(0)
  @Max(20)
  adults!: number;

  @ApiPropertyOptional({ example: [7], description: 'HTL-16: age of each child (0-17)' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(17, { each: true })
  childrenAges?: number[] = [];
}

// Body for POST /api/hotel-bookings (HTL-16, HTL-18)
export class CreateHotelBookingDto {
  @ApiProperty({ description: 'Hotel id' })
  @IsMongoId()
  hotelId!: string;

  @ApiProperty({ example: '2026-12-24' })
  @Matches(DAY, { message: 'checkIn must look like 2026-12-24' })
  checkIn!: string;

  @ApiProperty({ example: '2026-12-26' })
  @Matches(DAY, { message: 'checkOut must look like 2026-12-26' })
  checkOut!: string;

  @ApiProperty({ type: [BookedRoomDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ArrayUnique((r: BookedRoomDto) => r.roomId, { message: 'each room can be listed only once' })
  @ValidateNested({ each: true })
  @Type(() => BookedRoomDto)
  rooms!: BookedRoomDto[];
}
