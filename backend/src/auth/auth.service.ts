import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { Model } from 'mongoose';
import { AccountStatus, Role } from '../common/enums/role.enum';
import { JwtPayload } from '../common/interfaces/jwt-payload.interface';
import { User, UserDocument } from '../users/schemas/user.schema';
import {
  BCRYPT_ROUNDS,
  LOCK_MINUTES,
  MAX_FAILED_LOGINS,
  REFRESH_TOKEN_DAYS,
  SESSION_IDLE_MINUTES,
} from './auth.constants';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly jwtService: JwtService,
  ) {}

  // ACC-01: register a normal traveler (admins are seeded, never self-registered)
  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase().trim();

    const exists = await this.userModel.exists({ email });
    if (exists) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.userModel.create({
      email,
      name: dto.name.trim(),
      passwordHash,
      role: Role.USER, // always "user" - nobody can register as admin/moderator
      termsAcceptedAt: new Date(), // ACC-01: consent is mandatory (checked in RegisterDto)
    });
    return user; // toJSON in the schema hides passwordHash
  }

  // ACC-04, ACC-05: login with failed-attempt lockout
  async login(dto: LoginDto) {
    const user = await this.userModel.findOne({ email: dto.email.toLowerCase().trim() });

    // Same message for "no such email" and "wrong password" so attackers can't guess emails
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // 1. Is the account currently locked?
    if (user.lockUntil && user.lockUntil > new Date()) {
      const minutes = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
      throw new ForbiddenException(
        `Account locked after too many failed attempts. Try again in ${minutes} minute(s)`,
      );
    }

    // 2. Check the password
    const passwordOk = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordOk) {
      user.failedLoginAttempts += 1;
      if (user.failedLoginAttempts >= MAX_FAILED_LOGINS) {
        user.lockUntil = new Date(Date.now() + LOCK_MINUTES * 60000);
        user.failedLoginAttempts = 0;
      }
      await user.save();
      throw new UnauthorizedException('Invalid email or password');
    }

    // 3. Suspended / deactivated accounts cannot log in
    if (user.status !== AccountStatus.ACTIVE) {
      throw new ForbiddenException(`Your account is ${user.status}`);
    }

    // 4. Success: reset the counter and create the token
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    // 5. Create the access + refresh tokens (stores the refresh token hash and the activity time)
    const tokens = await this.issueTokens(user);
    return { ...tokens, user };
  }

  // ACC-06 / ACC-19: access token (JWT) + random refresh token.
  // Only a SHA-256 hash of the refresh token is stored, so a database leak does not leak sessions.
  private async issueTokens(user: UserDocument) {
    const payload: JwtPayload = { sub: user._id.toString(), role: user.role };
    const accessToken = await this.jwtService.signAsync(payload);
    const refreshToken = randomBytes(48).toString('hex');
    user.refreshTokenHash = this.hashToken(refreshToken);
    user.refreshTokenExpiresAt = new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);
    user.lastActivityAt = new Date();
    await user.save();
    return { accessToken, refreshToken };
  }

  // ACC-06: exchange a valid refresh token for new tokens (the old refresh token stops working)
  async refresh(refreshToken: string | undefined) {
    if (!refreshToken) {
      throw new UnauthorizedException('No refresh token, please log in');
    }
    const user = await this.userModel.findOne({ refreshTokenHash: this.hashToken(refreshToken) });
    if (!user || !user.refreshTokenExpiresAt || user.refreshTokenExpiresAt < new Date()) {
      throw new UnauthorizedException('Session expired, please log in again');
    }
    const idleMs = user.lastActivityAt ? Date.now() - user.lastActivityAt.getTime() : Infinity;
    if (idleMs > SESSION_IDLE_MINUTES * 60000) {
      await this.revokeSession(user);
      throw new UnauthorizedException('Session expired after 30 minutes of inactivity, please log in again');
    }
    if (user.status !== AccountStatus.ACTIVE) {
      await this.revokeSession(user);
      throw new ForbiddenException(`Your account is ${user.status}`);
    }
    return { ...(await this.issueTokens(user)), user };
  }

  // ACC-06: logout revokes the refresh token on the server
  async logout(refreshToken: string | undefined) {
    if (!refreshToken) return;
    const user = await this.userModel.findOne({ refreshTokenHash: this.hashToken(refreshToken) });
    if (user) await this.revokeSession(user);
  }

  private async revokeSession(user: UserDocument) {
    user.refreshTokenHash = null;
    user.refreshTokenExpiresAt = null;
    await user.save();
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  // ACC-08: change password (must know the current one)
  async changePassword(user: UserDocument, dto: ChangePasswordDto) {
    const currentOk = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!currentOk) {
      throw new BadRequestException('Current password is incorrect');
    }
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('New password must be different from the current one');
    }
    user.passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    user.mustChangePassword = false; // ACC-07a / ACC-13: temporary password replaced
    await user.save();
    return { message: 'Password changed successfully' };
  }
}
