import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AirportsService } from './airports.service';
import { ListAirportsDto } from './list-airports.dto';

@ApiTags('Airports')
@Controller('airports') // -> /api/airports
export class AirportsController {
  constructor(private readonly airportsService: AirportsService) {}

  @Get()
  @ApiOperation({ summary: 'FLT-02 List/search airports (public, read-only)' })
  list(@Query() dto: ListAirportsDto) {
    return this.airportsService.list(dto);
  }
}
