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

    // 4. Attach the user so controllers can use @CurrentUser()
    request.user = user;
    return true;
  }
}
