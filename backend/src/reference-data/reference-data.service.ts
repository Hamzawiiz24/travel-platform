import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Attraction, AttractionDocument } from './schemas/attraction.schema';
import { City, CityDocument } from './schemas/city.schema';
import { Country, CountryDocument } from './schemas/country.schema';

@Injectable()
export class ReferenceDataService {
  constructor(
    @InjectModel(Country.name) private readonly countryModel: Model<CountryDocument>,
    @InjectModel(City.name) private readonly cityModel: Model<CityDocument>,
    @InjectModel(Attraction.name) private readonly attractionModel: Model<AttractionDocument>,
  ) {}

  countries() {
    return this.countryModel.find().sort('name').select('code name currency');
  }

  // Supported currencies = the currency codes listed in Countries.csv
  async currencies() {
    const codes = await this.countryModel.distinct('currency');
    return codes.sort();
  }

  async isSupportedCurrency(code: string) {
    return !!(await this.countryModel.exists({ currency: code.toUpperCase() }));
  }

  cities(countryCode?: string) {
    const filter = countryCode ? { countryCode: countryCode.toUpperCase() } : {};
    return this.cityModel.find(filter).sort('name').select('cityId name countryCode');
  }

  attractions(cityId?: string) {
    const filter = cityId ? { cityId } : {};
    return this.attractionModel.find(filter).sort('name').select('attractionId name cityId');
  }
}
