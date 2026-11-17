import { Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import type { UserDocument } from '../users/schemas/user.schema';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiCookieAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'List my in-app notifications' })
  findMine(@CurrentUser() user: UserDocument, @Query() query: PaginationQueryDto) {
    return this.notificationsService.findMine(user._id, query);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark one of my notifications as read' })
  markAsRead(@Param('id') id: string, @CurrentUser() user: UserDocument) {
    return this.notificationsService.markAsRead(id, user._id);
  }
}
