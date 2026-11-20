import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsOptional,
  Matches,
  ValidateNested,
} from 'class-validator';
import { CabinDto } from './cabin.dto';

// "2026-12-20T09:30" = local wall-clock time at the airport (no time zone)
const LOCAL_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const IATA = /^[A-Za-z]{3}$/;

// Body for POST /api/flights (FLT-03, FLT-04)
// The airline is NOT in the body: it is taken from the logged-in moderator.
export class CreateFlightDto {
  @ApiProperty({ example: 'EK924' })
  @Matches(/^[A-Za-z0-9]{2,8}$/, { message: 'flightNumber must be 2-8 letters or digits' })
  flightNumber!: string;

  @ApiProperty({ example: 'DXB', description: 'IATA code of the departure airport' })
  @Matches(IATA, { message: 'departureAirport must be a 3-letter IATA code' })
  departureAirport!: string;

  @ApiProperty({ example: 'CAI', description: 'IATA code of the arrival airport' })
  @Matches(IATA, { message: 'arrivalAirport must be a 3-letter IATA code' })
  arrivalAirport!: string;

  @ApiProperty({ example: '2026-12-20T09:30', description: 'Local time at the departure airport' })
  @Matches(LOCAL_DATETIME, { message: 'departureLocal must look like 2026-12-20T09:30' })
  departureLocal!: string;

  @ApiProperty({ example: '2026-12-20T11:45', description: 'Local time at the arrival airport' })
  @Matches(LOCAL_DATETIME, { message: 'arrivalLocal must look like 2026-12-20T11:45' })
  arrivalLocal!: string;

  @ApiPropertyOptional({ type: [CabinDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(4)
  @ArrayUnique((cabin: CabinDto) => cabin.class, {
    message: 'each cabin class can be used at most once per flight',
  })
  @ValidateNested({ each: true })
  @Type(() => CabinDto)
  cabins?: CabinDto[];
}
