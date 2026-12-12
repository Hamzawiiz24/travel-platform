import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { existsSync, readFileSync } from 'fs';
import { Model, Types } from 'mongoose';
import { join } from 'path';
import { BCRYPT_ROUNDS } from '../auth/auth.constants';
import { Role } from '../common/enums/role.enum';
import { Airport, AirportDocument } from '../reference-data/schemas/airport.schema';
import { Attraction, AttractionDocument } from '../reference-data/schemas/attraction.schema';
import { City, CityDocument } from '../reference-data/schemas/city.schema';
import { Country, CountryDocument } from '../reference-data/schemas/country.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { parseCsv } from './csv.util';

// Runs automatically every time the app starts.
// Safe to run many times: it only creates what is missing.
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly config: ConfigService,
    @InjectModel(Country.name) private readonly countryModel: Model<CountryDocument>,
    @InjectModel(City.name) private readonly cityModel: Model<CityDocument>,
    @InjectModel(Airport.name) private readonly airportModel: Model<AirportDocument>,
    @InjectModel(Attraction.name) private readonly attractionModel: Model<AttractionDocument>,
  ) {}

  async onApplicationBootstrap() {
    await this.seedAdmin();
    await this.seedReferenceData();
  }

  // GEN-12 / FLT-02: load the official reference datasets from backend/seed-data/*.csv.
  // Upserts by the official identifiers, so running it many times never creates duplicates.
  private async seedReferenceData() {
    // 1. Countries (code, name, currency)
    const countries = this.readCsv('Countries.csv');
    if (countries.length > 0) {
      await this.countryModel.bulkWrite(
        countries.map((c) => ({
          updateOne: {
            filter: { code: c.code.toUpperCase() },
            update: { $set: { name: c.name, currency: c.currency.toUpperCase() } },
            upsert: true,
          },
        })) as any,
      );
    }
    const countryIds = new Map<string, Types.ObjectId>(
      (await this.countryModel.find().select('code')).map((c) => [c.code, c._id]),
    );

    // 2. Cities (city_id, name, country_code)
    const cities = this.readCsv('Cities.csv').filter((c) =>
      this.knownOrWarn(countryIds, c.country_code.toUpperCase(), `city ${c.city_id}`),
    );
    if (cities.length > 0) {
      await this.cityModel.bulkWrite(
        cities.map((c) => ({
          updateOne: {
            filter: { cityId: c.city_id },
            update: {
              $set: {
                name: c.name,
                countryCode: c.country_code.toUpperCase(),
                country: countryIds.get(c.country_code.toUpperCase()),
              },
            },
            upsert: true,
          },
        })) as any,
      );
    }
    const cityIds = new Map<string, Types.ObjectId>(
      (await this.cityModel.find().select('cityId')).map((c) => [c.cityId, c._id]),
    );

    // The official Airports/Attractions files sometimes spell the city id with a capital
    // letter (e.g. LXR -> "Luxor" while the city id is "luxor"): match ignoring case and
    // always store the official city id from Cities.csv.
    const cityKeyByLower = new Map<string, string>([...cityIds.keys()].map((k) => [k.toLowerCase(), k]));
    const canonicalCity = (id: string) => cityKeyByLower.get(id.trim().toLowerCase()) ?? id;

    // 3. Airports (iata_code, name, city_id, country_code, time_zone)
    const airports = this.readCsv('Airports.csv')
      .map((a): Record<string, string> => ({ ...a, city_id: canonicalCity(a.city_id) }))
      .filter(
      (a) =>
        this.knownOrWarn(cityIds, a.city_id, `airport ${a.iata_code}`) &&
        this.knownOrWarn(countryIds, a.country_code.toUpperCase(), `airport ${a.iata_code}`) &&
        this.validTimeZoneOrWarn(a.time_zone, `airport ${a.iata_code}`),
    );
    if (airports.length > 0) {
      await this.airportModel.bulkWrite(
        airports.map((a) => ({
          updateOne: {
            filter: { iataCode: a.iata_code.toUpperCase() },
            update: {
              $set: {
                name: a.name,
                cityId: a.city_id,
                city: cityIds.get(a.city_id),
                countryCode: a.country_code.toUpperCase(),
                country: countryIds.get(a.country_code.toUpperCase()),
                timezone: a.time_zone,
              },
            },
            upsert: true,
          },
        })) as any,
      );
    }

    // 4. Attractions (attraction_id, name, city_id)
    const attractions = this.readCsv('Attractions.csv')
      .map((a): Record<string, string> => ({ ...a, city_id: canonicalCity(a.city_id) }))
      .filter((a) =>
      this.knownOrWarn(cityIds, a.city_id, `attraction ${a.attraction_id}`),
    );
    if (attractions.length > 0) {
      await this.attractionModel.bulkWrite(
        attractions.map((a) => ({
          updateOne: {
            filter: { attractionId: a.attraction_id },
            update: { $set: { name: a.name, cityId: a.city_id, city: cityIds.get(a.city_id) } },
            upsert: true,
          },
        })) as any,
      );
    }

    this.logger.log(
      `Reference data ready: ${countries.length} countries, ${cities.length} cities, ` +
        `${airports.length} airports, ${attractions.length} attractions`,
    );
  }

  // Accepts "Countries.csv" or the name the Google Sheet export gives ("Mock Data - Countries.csv.csv")
  private readCsv(fileName: string): Record<string, string>[] {
    const candidates = [fileName, `Mock Data - ${fileName}.csv`].map((name) => join(process.cwd(), 'seed-data', name));
    const filePath = candidates.find((path) => existsSync(path));
    if (!filePath) {
      this.logger.warn(`${fileName} not found in backend/seed-data - skipping`);
      return [];
    }
    return parseCsv(readFileSync(filePath, 'utf8'));
  }

  private knownOrWarn(ids: Map<string, Types.ObjectId>, key: string, what: string) {
    if (ids.has(key)) return true;
    this.logger.warn(`Skipping ${what}: unknown reference "${key}"`);
    return false;
  }

  private validTimeZoneOrWarn(timeZone: string, what: string) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone });
      return true;
    } catch {
      this.logger.warn(`Skipping ${what}: invalid time zone "${timeZone}"`);
      return false;
    }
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
