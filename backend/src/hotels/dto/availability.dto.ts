import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, Matches } from 'class-validator';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

// A range of nights: "from" = first night, "to" = last night (inclusive)
export class DateRangeDto {
  @ApiProperty({ example: '2026-12-01', description: 'First night (YYYY-MM-DD)' })
  @Matches(DAY, { message: 'from must look like 2026-12-01' })
  from!: string;

  @ApiProperty({ example: '2026-12-31', description: 'Last night, inclusive (YYYY-MM-DD)' })
  @Matches(DAY, { message: 'to must look like 2026-12-31' })
  to!: string;
}

// Body for POST /api/hotels/:id/rooms/:roomId/availability (HTL-04): add a bookable range
export class AddAvailabilityDto extends DateRangeDto {}

export enum AvailabilityAction {
  BLOCK = 'block', // HTL-06
  UNBLOCK = 'unblock', // HTL-06
  REMOVE_RANGE = 'remove-range', // HTL-05: remove bookable dates
}

// Body for PATCH /api/hotels/:id/rooms/:roomId/availability (HTL-05, HTL-06)
export class ChangeAvailabilityDto extends DateRangeDto {
  @ApiProperty({ enum: AvailabilityAction, example: AvailabilityAction.BLOCK })
  @IsEnum(AvailabilityAction)
  action!: AvailabilityAction;
}

// Query for GET /api/hotels/:id/availability (HTL-08)
export class CalendarQueryDto extends DateRangeDto {}
