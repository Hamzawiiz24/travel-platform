import { Controller, Get, Header, Param, Post, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import { FlightBookingsService } from './flight-bookings.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/enums/role.enum';
import type { UserDocument } from '../users/schemas/user.schema';

// Lives in the bookings module because these routes need bookings + payments.
// (FlightsModule cannot import bookings: bookings already import flights.)
@ApiTags('Flights')
@ApiCookieAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.AIRLINE_MODERATOR)
@Controller('flights') // -> /api/flights/...
export class FlightModerationController {
  constructor(private readonly bookingsService: FlightBookingsService) {}

  @Post(':id/cancel')
  @ApiOperation({ summary: 'FLT-06 Cancel my scheduled flight (100% refunds + notifications)' })
  cancelFlight(@Param('id') id: string, @CurrentUser() user: UserDocument) {
    return this.bookingsService.cancelFlight(id, user);
  }

  @Get(':id/bookings')
  @ApiOperation({ summary: 'FLT-29 Bookings and seats remaining for my flight' })
  bookings(@Param('id') id: string, @CurrentUser() user: UserDocument) {
    return this.bookingsService.bookingsForFlight(id, user);
  }

  @Get(':id/passengers/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="passengers.csv"')
  @ApiProduces('text/csv')
  @ApiOperation({ summary: 'FLT-29 Export the passenger list as CSV' })
  exportPassengers(@Param('id') id: string, @CurrentUser() user: UserDocument) {
    return this.bookingsService.passengersCsv(id, user);
  }
}
