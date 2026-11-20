import { PartialType } from '@nestjs/swagger';
import { CreateAirlineDto } from './create-airline.dto';

// Body for PATCH /api/airlines/:id (FLT-01)
// Same rules as CreateAirlineDto, but every field is optional.
export class UpdateAirlineDto extends PartialType(CreateAirlineDto) {}