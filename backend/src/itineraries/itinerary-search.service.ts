import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { SearchFlightsDto } from '../flights/dto/search-flights.dto';
import { FlightsService } from '../flights/flights.service';
import { SearchHotelsDto } from '../hotels/dto/search-hotels.dto';
import { HotelsService } from '../hotels/hotels.service';
import { Airport, AirportDocument } from '../reference-data/schemas/airport.schema';
import { ItineraryFlightsQueryDto, ItineraryHotelsQueryDto } from './dto/itinerary-search.dto';
import { ItinerariesService } from './itineraries.service';

/** Keeps only the values that were given, so the teammates' DTO defaults (page 1, limit 10...) stay in place */
function withoutUndefined<T extends object>(values: T): Partial<T> {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as Partial<T>;
}

// ITN-25 / ITN-26: no new search logic - the itinerary only supplies the city and the dates
@Injectable()
export class ItinerarySearchService {
  constructor(
    @InjectModel(Airport.name) private readonly airportModel: Model<AirportDocument>,
    private readonly itineraries: ItinerariesService,
    private readonly hotelsService: HotelsService,
    private readonly flightsService: FlightsService,
  ) {}

  // ITN-25: check-in = first day of the city group, check-out = the day after its last day
  async hotels(id: string, userId: Types.ObjectId, query: ItineraryHotelsQueryDto) {
    const itinerary = await this.itineraries.getOwnedOrFail(id, userId);
    const view = await this.itineraries.toResponse(itinerary);
    if (!view.cityGroups.length) throw new BadRequestException('Add at least one day to the itinerary first');

    const groupNumber = query.group ?? 1;
    const group = view.cityGroups[groupNumber - 1];
    if (!group) throw new BadRequestException(`group must be between 1 and ${view.cityGroups.length}`);

    const dto = Object.assign(
      new SearchHotelsDto(),
      withoutUndefined({
        city: group.cityId,
        checkIn: group.startDate,
        checkOut: group.checkOutDate,
        guests: query.guests,
        rooms: query.rooms,
        minPrice: query.minPrice,
        maxPrice: query.maxPrice,
        minRating: query.minRating,
        sortBy: query.sortBy,
        order: query.order,
        page: query.page,
        limit: query.limit,
      }),
    );
    const results = await this.hotelsService.search(dto);

    return {
      cityGroup: {
        number: groupNumber,
        cityId: group.cityId,
        cityName: group.cityName,
        firstDayNumber: group.firstDayNumber,
        lastDayNumber: group.lastDayNumber,
        checkIn: group.startDate,
        checkOut: group.checkOutDate,
        nights: group.dayCount,
      },
      results,
    };
  }
  
  // ITN-26: from an origin airport to ANY airport in the city of day 1.
  // Outbound date = start date, return date (round trip) = last day's date, unless given.
  async flights(id: string, userId: Types.ObjectId, query: ItineraryFlightsQueryDto) {
    const itinerary = await this.itineraries.getOwnedOrFail(id, userId);
    const view = await this.itineraries.toResponse(itinerary);
    if (!view.days.length) throw new BadRequestException('Add at least one day to the itinerary first');

    const firstDay = view.days[0];
    const lastDay = view.days[view.days.length - 1];
    const origin = query.from.toUpperCase();

    const airports = await this.airportModel.find({ cityId: firstDay.city.cityId }).select('iataCode name');
    const destinations = airports.filter((airport) => airport.iataCode !== origin);
    if (!destinations.length) {
      throw new BadRequestException(`No destination airport found in ${firstDay.city.name} (the city of day 1)`);
    }

    const departureDate = query.departureDate ?? firstDay.date;
    const returnDate = query.returnDate ?? (query.roundTrip ? lastDay.date : undefined);

    const searches = await Promise.all(
      destinations.map(async (airport) => ({
        to: { iataCode: airport.iataCode, name: airport.name },
        results: await this.flightsService.search(
          Object.assign(
            new SearchFlightsDto(),
            withoutUndefined({
              from: origin,
              to: airport.iataCode,
              departureDate,
              returnDate,
              adults: query.adults,
              children: query.children,
              infants: query.infants,
              cabinClass: query.cabinClass,
              sortBy: query.sortBy,
              order: query.order,
            }),
          ),
        ),
      })),
    );

    return {
      from: origin,
      destinationCity: firstDay.city,
      departureDate,
      returnDate: returnDate ?? null,
      searches,
    };
  }
}