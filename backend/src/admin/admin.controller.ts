import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import type { UserDocument } from '../users/schemas/user.schema';
import { AdminBookingsService } from './admin-bookings.service';
import { AdminProvidersService } from './admin-providers.service';
import { AdminService } from './admin.service';
import { AdminBookingsQueryDto } from './dto/admin-bookings-query.dto';
import { AdminResetPasswordDto } from './dto/admin-reset-password.dto';
import { AuditLogsQueryDto } from './dto/audit-logs-query.dto';
import { CreateModeratorDto } from './dto/create-moderator.dto';
import { ListAccountsQueryDto } from './dto/list-accounts-query.dto';

@ApiTags('Admin')
@ApiCookieAuth()
@UseGuards(JwtAuthGuard, RolesGuard) // 1) are you logged in?  2) are you an admin?
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly providersService: AdminProvidersService,
    private readonly bookingsService: AdminBookingsService,
  ) {}

  @Post('moderators')
  @ApiOperation({ summary: 'ACC-13 Create an airline or hotel moderator account' })
  createModerator(@CurrentUser() admin: UserDocument, @Body() dto: CreateModeratorDto) {
    return this.adminService.createModerator(admin, dto);
  }

  @Get('accounts')
  @ApiOperation({ summary: 'ACC-14 List all accounts (filter by role, status, search)' })
  listAccounts(@Query() query: ListAccountsQueryDto) {
    return this.adminService.listAccounts(query);
  }

  @Patch('accounts/:id/suspend')
  @ApiOperation({ summary: 'ACC-15, ACC-16 Suspend an account' })
  suspend(@CurrentUser() admin: UserDocument, @Param('id') id: string) {
    return this.adminService.suspend(admin, id);
  }

  @Patch('accounts/:id/reactivate')
  @ApiOperation({ summary: 'ACC-15, ACC-16 Reactivate an account' })
  reactivate(@CurrentUser() admin: UserDocument, @Param('id') id: string) {
    return this.adminService.reactivate(admin, id);
  }

  @Patch('providers/:type/:id/deactivate')
  @ApiParam({ name: 'type', enum: ['airline', 'hotel'] })
  @ApiOperation({ summary: 'ACC-15 Deactivate a hotel or airline (hidden from search, cannot be booked)' })
  deactivateProvider(
    @CurrentUser() admin: UserDocument,
    @Param('type') type: string,
    @Param('id') id: string,
  ) {
    return this.providersService.setActive(admin, type, id, false);
  }

  @Patch('providers/:type/:id/reactivate')
  @ApiParam({ name: 'type', enum: ['airline', 'hotel'] })
  @ApiOperation({ summary: 'ACC-15 Reactivate a hotel or airline' })
  reactivateProvider(
    @CurrentUser() admin: UserDocument,
    @Param('type') type: string,
    @Param('id') id: string,
  ) {
    return this.providersService.setActive(admin, type, id, true);
  }

  @Get('bookings')
  @ApiOperation({ summary: 'ACC-17 Inspect all platform bookings (flights and hotels)' })
  bookings(@Query() query: AdminBookingsQueryDto) {
    return this.bookingsService.list(query);
  }

  @Post('users/:id/reset-password')
  @ApiOperation({ summary: 'ACC-07a Admin-assisted password reset' })
  resetPassword(
    @CurrentUser() admin: UserDocument,
    @Param('id') id: string,
    @Body() dto: AdminResetPasswordDto,
  ) {
    return this.adminService.resetPassword(admin, id, dto);
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'GEN-07 View administrative audit logs' })
  auditLogs(@Query() query: AuditLogsQueryDto) {
    return this.adminService.auditLogs(query);
  }
}
