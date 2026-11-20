import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  Length,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';
import { PassengerType } from '../schemas/flight-booking.schema';

// One passenger (FLT-19)
export class PassengerDto {
  @ApiProperty({ example: 'Jana' })
  @Length(1, 50)
  firstName!: string;

  @ApiProperty({ example: 'Omara' })
  @Length(1, 50)
  lastName!: string;

  @ApiProperty({ enum: PassengerType, example: PassengerType.ADULT })
  @IsEnum(PassengerType)
  type!: PassengerType;

  @ApiProperty({ example: '2000-05-14' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'dateOfBirth must look like 2000-05-14' })
  dateOfBirth!: string;

  @ApiProperty({ example: 'A12345678', description: 'Passport or ID number' })
  @Matches(/^[A-Za-z0-9]{5,20}$/, { message: 'documentNumber must be 5-20 letters or digits' })
  documentNumber!: string;

  @ApiPropertyOptional({ example: 1, default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  extraBags?: number = 0;
}

// Body for POST /api/flight-bookings (FLT-19, FLT-21): fill the held booking
export class AddPassengersDto {
  @ApiProperty({ description: 'The held booking id from /flight-bookings/hold' })
  @IsMongoId()
  bookingId!: string;

  @ApiProperty({ type: [PassengerDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(27)
  @ValidateNested({ each: true })
  @Type(() => PassengerDto)
  passengers!: PassengerDto[];
}
