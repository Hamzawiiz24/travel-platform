import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import type { UserDocument } from '../users/schemas/user.schema';
import { ItineraryFlightsQueryDto, ItineraryHotelsQueryDto } from './dto/itinerary-search.dto';
import { ItinerarySearchService } from './itinerary-search.service';

@ApiTags('Itineraries')
@ApiCookieAuth('access_token')
@UseGuards(JwtAuthGuard)
@Controller('itineraries')
export class ItinerarySearchController {
  constructor(private readonly search: ItinerarySearchService) {}

  @Get(':id/hotels')
  @ApiOperation({ summary: 'ITN-25 Hotels for a city group of my itinerary (check-in = first day, check-out = day after last day)' })
  hotels(@CurrentUser() user: UserDocument, @Param('id') id: string, @Query() query: ItineraryHotelsQueryDto) {
    return this.search.hotels(id, user._id, query);
  }

  @Get(':id/flights')
  @ApiOperation({ summary: 'ITN-26 Flights from an origin airport to the city of day 1 (one-way or round trip)' })
  flights(@CurrentUser() user: UserDocument, @Param('id') id: string, @Query() query: ItineraryFlightsQueryDto) {
    return this.search.flights(id, user._id, query);
  }
}