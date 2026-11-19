import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ReferenceDataService } from './reference-data.service';

// Public, read-only reference data (GEN-12) for forms and dropdowns
@ApiTags('Reference data')
@Controller('reference')
export class ReferenceDataController {
  constructor(private readonly referenceData: ReferenceDataService) {}

  @Get('countries')
  @ApiOperation({ summary: 'GEN-12, ITN-01 List of countries (code, name, currency)' })
  countries() {
    return this.referenceData.countries();
  }

  @Get('currencies')
  @ApiOperation({ summary: 'GEN-12, ITN-18 Supported currency codes' })
  currencies() {
    return this.referenceData.currencies();
  }

  @Get('cities')
  @ApiQuery({ name: 'country', required: false, example: 'EG' })
  @ApiOperation({ summary: 'GEN-12, ITN-05 List of cities (optionally of one country)' })
  cities(@Query('country') country?: string) {
    return this.referenceData.cities(country);
  }

  @Get('attractions')
  @ApiQuery({ name: 'city', required: false, example: 'cairo' })
  @ApiOperation({ summary: 'GEN-12 List of attractions (optionally of one city)' })
  attractions(@Query('city') city?: string) {
    return this.referenceData.attractions(city);
  }
}
