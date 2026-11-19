import { Body, Controller, Delete, Get, Patch, Res, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { COOKIE_NAME, REFRESH_COOKIE_NAME } from '../auth/auth.constants';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { UpdateMeDto } from './dto/update-me.dto';
import type { UserDocument } from './schemas/user.schema';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiCookieAuth()
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'ACC-11 View my profile' })
  getMe(@CurrentUser() user: UserDocument) {
    return user;
  }

  @Patch('me')
  @ApiOperation({ summary: 'ACC-09 Update my profile (name, currency, language)' })
  updateMe(@CurrentUser() user: UserDocument, @Body() dto: UpdateMeDto) {
    return this.usersService.updateMe(user, dto);
  }

  @Delete('me')
  @ApiOperation({ summary: 'ACC-12 Deactivate my account (also logs me out)' })
  async deleteMe(@CurrentUser() user: UserDocument, @Res({ passthrough: true }) res: Response) {
    const result = await this.usersService.deactivateMe(user);
    res.clearCookie(COOKIE_NAME, { path: '/' });
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
    return result;
  }
}
