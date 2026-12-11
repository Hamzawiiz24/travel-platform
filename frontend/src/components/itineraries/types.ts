// Shapes returned by the itinerary endpoints (see backend/src/itineraries)

export interface DayCity {
  _id?: string;
  cityId: string;
  name: string;
}

export interface ItineraryDay {
  _id: string;
  dayNumber: number;
  order: number;
  date: string;
  city: DayCity;
  notes: string;
}

export interface CityGroup {
  cityId: string;
  cityName: string;
  firstDayNumber: number;
  lastDayNumber: number;
  startDate: string;
  endDate: string;
  checkOutDate: string;
  dayCount: number;
  dayIds: string[];
  subtotal?: number;
}

export interface ActivityImage {
  _id: string;
  url: string;
}

export interface Activity {
  _id: string;
  dayId: string;
  name: string;
  description: string;
  time: string | null;
  cost: number | null;
  currency: string | null;
  images: ActivityImage[];
}

export type BudgetCategory = 'food' | 'accommodation' | 'local_transport' | 'activities';

export interface BudgetEntry {
  _id: string;
  dayId: string;
  category: BudgetCategory;
  description: string;
  amount: number;
  currency: string;
}

export type TransportMode = 'flight' | 'train' | 'bus' | 'car' | 'ferry' | 'other';

export interface TransportCost {
  _id: string;
  dayId: string;
  mode: TransportMode;
  fromCityId: string;
  toCityId: string;
  amount: number;
  currency: string;
  notes: string;
}

export interface ItineraryListItem {
  _id: string;
  title: string;
  countries: string[];
  startDate: string;
  dayCount: number;
  isPublic: boolean;
  isHidden: boolean;
  updatedAt: string;
}

export interface Person {
  _id: string;
  name: string;
}

export interface BudgetSummary {
  currency: string;
  rateDate: string | null;
  ratesStale: boolean;
  byCategory: Record<BudgetCategory, number>;
  intercityTransport: number;
  grandTotal: number;
  days: { dayId: string; dayNumber: number; total: number }[];
  cityGroups: CityGroup[];
}

export interface ItineraryDetail {
  _id: string;
  title: string;
  description: string;
  countries: string[];
  startDate: string;
  endDate: string;
  dayCount: number;
  isPublic: boolean;
  isHidden?: boolean;
  clonedFrom: string | null;
  originalAuthor: Person | string | null;
  author?: Person;
  days: ItineraryDay[];
  cityGroups: CityGroup[];
  activities: Activity[];
  budgetEntries: BudgetEntry[];
  transportCosts: TransportCost[];
  budget?: BudgetSummary | { error: string };
}

export interface PublicItineraryItem {
  _id: string;
  title: string;
  countries: string[];
  cities: string[];
  startDate: string;
  dayCount: number;
  author: Person | null;
  originalAuthor: Person | null;
  createdAt: string;
}

export interface PublicItineraryList {
  items: PublicItineraryItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Country {
  code: string;
  name: string;
  currency?: string;
}

export interface CityRef {
  cityId: string;
  name: string;
  countryCode: string;
}

export interface AttractionRef {
  attractionId: string;
  name: string;
  cityId: string;
}

export const CATEGORY_LABELS: Record<BudgetCategory, string> = {
  food: 'Food',
  accommodation: 'Accommodation',
  local_transport: 'Local transport',
  activities: 'Activities',
};

export const TRANSPORT_LABELS: Record<TransportMode, string> = {
  flight: 'Flight',
  train: 'Train',
  bus: 'Bus',
  car: 'Car',
  ferry: 'Ferry',
  other: 'Other',
};
