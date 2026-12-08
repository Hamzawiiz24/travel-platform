import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import type { UserDocument } from '../users/schemas/user.schema';
import { CreateHotelBookingDto } from './dto/create-hotel-booking.dto';
import { HotelBookingsService } from './hotel-bookings.service';

// Every route here: logged-in registered user only. Ownership is checked in the service.
@ApiTags('Hotel Bookings')
@ApiCookieAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER)
@Controller('hotel-bookings') // -> /api/hotel-bookings
export class HotelBookingsController {
  constructor(private readonly bookingsService: HotelBookingsService) {}

  @Post()
  @ApiOperation({ summary: 'HTL-16, HTL-18 Book one or more rooms (held 10 minutes, no double booking)' })
  create(@Body() dto: CreateHotelBookingDto, @CurrentUser() user: UserDocument) {
    return this.bookingsService.create(dto, user);
  }

  @Get()
  @ApiOperation({ summary: 'HTL-20 My hotel reservations (upcoming, past, cancelled, pending payment)' })
  findMine(@CurrentUser() user: UserDocument) {
    return this.bookingsService.findMine(user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'HTL-20, PAY-03, HTL-23 One of my reservations: details, payment, refunds, review' })
  findOne(@Param('id') id: string, @CurrentUser() user: UserDocument) {
    return this.bookingsService.findOneDetails(id, user);
  }

  @Get(':id/refund-preview')
  @ApiOperation({ summary: 'HTL-21 See the refund before cancelling (hotel tiers, HTL-10)' })
  refundPreview(@Param('id') id: string, @CurrentUser() user: UserDocument) {
    return this.bookingsService.refundPreview(id, user);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'HTL-21, PAY-03 Cancel my confirmed reservation + refund' })
  cancel(@Param('id') id: string, @CurrentUser() user: UserDocument) {
    return this.bookingsService.cancel(id, user);
  }
}
