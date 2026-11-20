import { Module } from '@nestjs/common';
import { AdminBookingsService } from './admin-bookings.service';
import { AdminController } from './admin.controller';
import { AdminProvidersService } from './admin-providers.service';
import { AdminService } from './admin.service';

@Module({
  controllers: [AdminController],
  providers: [AdminService, AdminProvidersService, AdminBookingsService],
})
export class AdminModule {}
