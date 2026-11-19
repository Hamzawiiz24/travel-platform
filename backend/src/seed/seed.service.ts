import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import { BCRYPT_ROUNDS } from '../auth/auth.constants';
import { Role } from '../common/enums/role.enum';
import { User, UserDocument } from '../users/schemas/user.schema';

// Runs automatically every time the app starts.
// Safe to run many times: it only creates what is missing.
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap() {
    await this.seedAdmin();
    // Reference data (countries, cities, airports, attractions) will be added here in stage 3
  }

  // Administrator accounts must be seeded - admin self-registration is not allowed
  private async seedAdmin() {
    const email = this.config.get<string>('ADMIN_EMAIL')?.toLowerCase().trim();
    const password = this.config.get<string>('ADMIN_PASSWORD');

    if (!email || !password) {
      this.logger.warn('ADMIN_EMAIL / ADMIN_PASSWORD not set in .env - skipping admin seed');
      return;
    }

    const existing = await this.userModel.exists({ email });
    if (existing) return; // already seeded

    await this.userModel.create({
      email,
      name: 'Platform Admin',
      passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
      role: Role.ADMIN,
    });
    this.logger.log(`Seeded administrator account: ${email}`);
  }
}
