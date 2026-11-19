import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from '../../users/schemas/user.schema';
import { AccountStatus } from '../enums/role.enum';
import { SESSION_IDLE_MINUTES } from '../../auth/auth.constants';
import { JwtPayload } from '../interfaces/jwt-payload.interface';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    // 1. Read the token from the httpOnly cookie (never from localStorage)
    const token = request.cookies?.access_token;
    if (!token) {
      throw new UnauthorizedException('You must be logged in');
    }

    // 2. Check the signature and expiry
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Session expired or invalid, please log in again');
    }

    // 3. Load the user from the DB on every request, so a suspension works immediately
    const user = await this.userModel.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('User no longer exists');
    }
    if (user.status !== AccountStatus.ACTIVE) {
      throw new ForbiddenException(`Your account is ${user.status}`);
    }

    // 4. ACC-06: logged out (refresh token revoked) or 30 minutes without activity = session over
    if (!user.refreshTokenHash) {
      throw new UnauthorizedException('You are logged out, please log in again');
    }
    const idleMs = user.lastActivityAt ? Date.now() - user.lastActivityAt.getTime() : Infinity;
    if (idleMs > SESSION_IDLE_MINUTES * 60000) {
      await this.userModel.updateOne({ _id: user._id }, { refreshTokenHash: null, refreshTokenExpiresAt: null });
      throw new UnauthorizedException('Session expired after 30 minutes of inactivity, please log in again');
    }

    // 5. ACC-07a / ACC-13: a temporary password must be changed before doing anything else
    const path: string = (request.originalUrl ?? request.url ?? '').split('?')[0];
    const allowedWithTemporaryPassword = ['/api/auth/change-password', '/api/auth/me', '/api/auth/logout'];
    if (user.mustChangePassword && !allowedWithTemporaryPassword.includes(path)) {
      throw new ForbiddenException('You must change your temporary password first (PATCH /api/auth/change-password)');
    }

    // 6. Remember the activity time (at most once per minute, to avoid a database write on every request)
    if (idleMs > 60000) {
      user.lastActivityAt = new Date();
      await this.userModel.updateOne({ _id: user._id }, { lastActivityAt: user.lastActivityAt });
    }

    // 7. Attach the user so controllers can use @CurrentUser()
    request.user = user;
    return true;
  }
}
