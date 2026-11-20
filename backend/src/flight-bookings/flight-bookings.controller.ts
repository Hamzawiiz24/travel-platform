import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FlightBookingsService } from './flight-bookings.service';
import { HoldFlightDto } from './dto/hold-flight.dto';
import { AddPassengersDto } from './dto/add-passengers.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/enums/role.enum';
import type { UserDocument } from '../users/schemas/user.schema';

// Every route here: logged-in registered user only
@ApiTags('Flight Bookings')
@ApiCookieAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER)
@Controller('flight-bookings') // -> /api/flight-bookings
export class FlightBookingsController {
  constructor(private readonly bookingsService: FlightBookingsService) {}

  // ---- Fixed paths FIRST ----

  @Post('hold')
  @ApiOperation({ summary: 'FLT-22 Hold seats for 10 minutes (atomic, no overbooking)' })
  hold(@Body() dto: HoldFlightDto, @CurrentUser() user: UserDocument) {
    return this.bookingsService.hold(dto, user);
  }

  @Post()
  @ApiOperation({ summary: 'FLT-19, FLT-21 Add passengers + baggage to a held booking, get summary' })
  addPassengers(@Body() dto: AddPassengersDto, @CurrentUser() user: UserDocument) {
    return this.bookingsService.addPassengers(dto, user);
  }

  @Get()
  @ApiOperation({ summary: 'FLT-25 My flight bookings (upcoming, past, cancelled)' })
  findMine(@CurrentUser() user: UserDocument) {
    return this.bookingsService.findMine(user);
  }

  // ---- :id routes ----

  @Get(':id')
  @ApiOperation({ summary: 'FLT-25 One of my flight bookings (full details)' })
  findOne(@Param('id') id: string, @CurrentUser() user: UserDocument) {
    return this.bookingsService.findOne(id, user);
  }

  @Get(':id/refund-preview')
  @ApiOperation({ summary: 'FLT-26 See the refund before cancelling (airline tiers, FLT-09)' })
  refundPreview(@Param('id') id: string, @CurrentUser() user: UserDocument) {
    return this.bookingsService.refundPreview(id, user);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'FLT-26, PAY-03 Cancel my confirmed booking + refund' })
  cancel(@Param('id') id: string, @CurrentUser() user: UserDocument) {
    return this.bookingsService.cancel(id, user);
  }

  @Get(':id/e-ticket')
  @ApiOperation({ summary: 'FLT-23 E-ticket of a confirmed booking' })
  eTicket(@Param('id') id: string, @CurrentUser() user: UserDocument) {
    return this.bookingsService.eTicket(id, user);
  }
}

