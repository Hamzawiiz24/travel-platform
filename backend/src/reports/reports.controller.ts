import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import type { UserDocument } from '../users/schemas/user.schema';
import { CreateReportDto, ReportListQueryDto, ResolveReportDto } from './dto/report.dto';
import { ReportsService } from './reports.service';

@ApiTags('Reports')
@ApiCookieAuth('access_token')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'GEN-09 Report a post, comment, review or itinerary (once per item, 409 if repeated)' })
  create(@CurrentUser() user: UserDocument, @Body() dto: CreateReportDto) {
    return this.reports.create(user, dto);
  }
}

// GEN-10: admin only (JwtAuthGuard first, then RolesGuard checks the role)
@ApiTags('Admin moderation')
@ApiCookieAuth('access_token')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminModerationController {
  constructor(private readonly reports: ReportsService) {}

  @Get('reports')
  @ApiOperation({ summary: 'GEN-09, GEN-10 List reports (default: open) with reporter and content preview' })
  list(@Query() query: ReportListQueryDto) {
    return this.reports.list(query);
  }

  @Patch('reports/:id')
  @ApiOperation({ summary: 'GEN-10 Resolve a report: dismiss, hide the content, or delete it (audited)' })
  resolve(@CurrentUser() admin: UserDocument, @Param('id') id: string, @Body() dto: ResolveReportDto) {
    return this.reports.resolve(id, admin, dto);
  }

  @Patch('content/:type/:id/hide')
  @ApiOperation({ summary: 'GEN-10 Hide a post, comment, review or itinerary directly (audited)' })
  hide(@CurrentUser() admin: UserDocument, @Param('type') type: string, @Param('id') id: string) {
    return this.reports.hideContent(type, id, admin);
  }

  @Delete('content/:type/:id')
  @ApiOperation({ summary: 'GEN-10 Delete a post, comment, review or itinerary directly (audited)' })
  remove(@CurrentUser() admin: UserDocument, @Param('type') type: string, @Param('id') id: string) {
    return this.reports.deleteContent(type, id, admin);
  }
}