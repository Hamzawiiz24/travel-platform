import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

// FLT-30: the only flight statuses
export enum FlightStatus {
  SCHEDULED = 'scheduled',
  CANCELLED = 'cancelled',
  DEPARTED = 'departed',
}

// FLT-04: the fixed set of cabin classes
export enum CabinClass {
  ECONOMY = 'economy',
  PREMIUM_ECONOMY = 'premium_economy',
  BUSINESS = 'business',
  FIRST = 'first',
}

// ---------- Embedded: one cabin category of a flight (FLT-04) ----------
// Keeps its own _id, so bookings can point to "this cabin" (cabinId).
@Schema()
export class Cabin {
  _id!: Types.ObjectId;

  @Prop({ type: String, enum: CabinClass, required: true })
  class!: CabinClass;

  @Prop({ required: true, min: 1 })
  totalSeats!: number;

  // = totalSeats - booked - held (FLT-11). Changed ONLY by atomic $inc (FLT-22).
  @Prop({ required: true, min: 0 })
  availableSeats!: number;

  // Price per seat in the platform currency (PAY-04)
  @Prop({ required: true, min: 0 })
  price!: number;

  // Free baggage allowance: number of bags + max kg per bag (FLT-04)
  @Prop({ required: true, min: 0 })
  freeBags!: number;

  @Prop({ required: true, min: 1 })
  maxBagWeightKg!: number;
}
export const CabinSchema = SchemaFactory.createForClass(Cabin);

// ---------- Main document: Flight (FLT-03) ----------
export type FlightDocument = HydratedDocument<Flight>;

@Schema({ timestamps: true })
export class Flight {
  @Prop({ type: Types.ObjectId, ref: 'Airline', required: true })
  airline!: Types.ObjectId;

  @Prop({ required: true, uppercase: true, trim: true })
  flightNumber!: string;

  @Prop({ type: Types.ObjectId, ref: 'Airport', required: true })
  departureAirport!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Airport', required: true })
  arrivalAirport!: Types.ObjectId;

  // Always stored in UTC (Part 0 rule; FLT-03)
  @Prop({ required: true })
  departureTime!: Date;

  @Prop({ required: true })
  arrivalTime!: Date;

  // Local departure date at the departure airport, e.g. "2026-12-01".
  // Used to block a duplicate flight number on the same day (FLT-03).
  @Prop({ required: true })
  departureLocalDate!: string;

  @Prop({ type: String, enum: FlightStatus, default: FlightStatus.SCHEDULED })
  status!: FlightStatus;

  @Prop({ type: [CabinSchema], default: [] })
  cabins!: Types.DocumentArray<Cabin & { _id: Types.ObjectId }>;
}

export const FlightSchema = SchemaFactory.createForClass(Flight);

// Fast search by route + time (FLT-11)
FlightSchema.index({ departureAirport: 1, arrivalAirport: 1, departureTime: 1 });

// FLT-03: same airline cannot reuse a flight number on the same departure date
FlightSchema.index(
  { airline: 1, flightNumber: 1, departureLocalDate: 1 },
  { unique: true },
);