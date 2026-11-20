import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from '../../users/schemas/user.schema';
import { AccountStatus } from '../enums/role.enum';
import { SESSION_IDLE_MINUTES } from '../../auth/auth.constants';
import { JwtPayload } from '../interfaces/jwt-payload.interface';

// For PUBLIC endpoints that behave differently when someone is logged in
// (e.g. an author can see their own draft). Never blocks the request.
@Injectable()
export class OptionalJwtGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    request.user = null;

    const token = request.cookies?.access_token;
    if (!token) return true;

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token);
      const user = await this.userModel.findById(payload.sub);
      const idle = !user?.lastActivityAt || Date.now() - user.lastActivityAt.getTime() > SESSION_IDLE_MINUTES * 60000;
      if (user && user.status === AccountStatus.ACTIVE && user.refreshTokenHash && !idle) {
        request.user = user;
      }
    } catch {
      // invalid token: treat as guest
    }
    return true;
  }
}
