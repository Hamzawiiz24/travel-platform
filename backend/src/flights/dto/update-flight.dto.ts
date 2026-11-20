import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateFlightDto } from './create-flight.dto';

// Body for PATCH /api/flights/:id (FLT-05)
// Times can change; airports only while the flight has no bookings (checked in the service).
// Flight number and cabins are not edited here (cabins have their own endpoints).
export class UpdateFlightDto extends PartialType(
  OmitType(CreateFlightDto, ['flightNumber', 'cabins'] as const),
) {}
