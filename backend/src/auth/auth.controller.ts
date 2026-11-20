import { Body, Controller, Get, HttpCode, Patch, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import type { UserDocument } from '../users/schemas/user.schema';
import { ACCESS_TOKEN_SECONDS, COOKIE_NAME, REFRESH_COOKIE_NAME, REFRESH_TOKEN_DAYS } from './auth.constants';
import { AuthService } from './auth.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  // The token lives in an httpOnly cookie: JavaScript in the browser can't read it (protects against XSS)
  private cookieOptions() {
    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: true, // ACC-19: Secure cookie (browsers allow it on http://localhost)
      path: '/',
      maxAge: ACCESS_TOKEN_SECONDS * 1000,
    };
  }

  // The refresh token cookie is only sent to /api/auth routes (smaller attack surface)
  private refreshCookieOptions() {
    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: true,
      path: '/api/auth',
      maxAge: REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
    };
  }

  @Post('register')
  @ApiOperation({ summary: 'ACC-01 Register a new traveler account' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'ACC-04, ACC-05 Log in (sets the httpOnly access_token cookie)' })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const { accessToken, refreshToken, user } = await this.authService.login(dto);
    res.cookie(COOKIE_NAME, accessToken, this.cookieOptions());
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, this.refreshCookieOptions());
    // tokens are NOT returned in the body; mustChangePassword tells the frontend to show "set new password"
    return { message: 'Logged in successfully', mustChangePassword: user.mustChangePassword, user };
  }

  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'ACC-06 Log out (clears the cookie)' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.authService.logout(req.cookies?.[REFRESH_COOKIE_NAME]); // revoke on the server
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
    res.clearCookie(COOKIE_NAME, { path: '/' });
    return { message: 'Logged out successfully' };
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'ACC-06, ACC-19 Renew the session using the refresh_token cookie' })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    try {
      const { accessToken, refreshToken, user } = await this.authService.refresh(req.cookies?.[REFRESH_COOKIE_NAME]);
      res.cookie(COOKIE_NAME, accessToken, this.cookieOptions());
      res.cookie(REFRESH_COOKIE_NAME, refreshToken, this.refreshCookieOptions());
      return { message: 'Session refreshed', user };
    } catch (error) {
      res.clearCookie(COOKIE_NAME, { path: '/' });
      res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
      throw error;
    }
  }

  @Patch('change-password')
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'ACC-08 Change my password' })
  changePassword(@CurrentUser() user: UserDocument, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(user, dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'ACC-04, ACC-19 Who am I? (current logged-in user)' })
  me(@CurrentUser() user: UserDocument) {
    return user;
  }
}
