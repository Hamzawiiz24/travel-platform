import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsMongoId, IsOptional } from 'class-validator';
import { BOOKING_TYPES } from '../booking-provider.interface';
import type { BookingType } from '../booking-provider.interface';

// Only Stripe's official TEST payment-method ids are accepted - never card numbers.
// Milestone 1 has no frontend, so this lets the TAs complete a payment in Swagger.
export const TEST_PAYMENT_METHODS = [
  'pm_card_visa',
  'pm_card_mastercard',
  'pm_card_chargeDeclined',
  'pm_card_chargeDeclinedInsufficientFunds',
];

// Body for POST /api/payments (PAY-01)
export class CreatePaymentDto {
  @ApiProperty({ enum: BOOKING_TYPES, example: 'flight' })
  @IsIn(BOOKING_TYPES)
  bookingType!: BookingType;

  @ApiProperty({ description: 'The held booking id' })
  @IsMongoId()
  bookingId!: string;

  @ApiPropertyOptional({
    enum: TEST_PAYMENT_METHODS,
    example: 'pm_card_visa',
    description: 'Stripe TEST payment method (pm_card_chargeDeclined to test a failure)',
  })
  @IsOptional()
  @IsIn(TEST_PAYMENT_METHODS)
  testPaymentMethod?: string;
}

// Body for POST /api/payments/:id/retry (PAY-01)
export class RetryPaymentDto {
  @ApiPropertyOptional({ enum: TEST_PAYMENT_METHODS, example: 'pm_card_visa' })
  @IsOptional()
  @IsIn(TEST_PAYMENT_METHODS)
  testPaymentMethod?: string;
}

