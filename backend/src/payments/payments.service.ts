import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import Stripe from 'stripe';
import { Payment, PaymentDocument, PaymentStatus } from './schemas/payment.schema';
import { Refund, RefundDocument, RefundStatus } from './schemas/refund.schema';
import { BOOKING_TYPES } from './booking-provider.interface';
import type { BookingProvider, BookingType } from './booking-provider.interface';
import { CreatePaymentDto, RetryPaymentDto } from './dto/payment.dto';
import { NotificationsService } from '../notifications/notifications.service';
import type { UserDocument } from '../users/schemas/user.schema';

// Stripe works in the smallest currency unit (cents)
const toCents = (amount: number) => Math.round(amount * 100);

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private stripeClient: Stripe | null = null;
  // Registry: 'flight' -> FlightBookingsService, 'hotel' -> HotelBookingsService
  private readonly providers = new Map<BookingType, BookingProvider>();

  constructor(
    @InjectModel(Payment.name) private readonly paymentModel: Model<PaymentDocument>,
    @InjectModel(Refund.name) private readonly refundModel: Model<RefundDocument>,
    private readonly config: ConfigService,
    private readonly notificationsService: NotificationsService,
  ) {}

  // Created only when first needed, so teammates without a Stripe key can still run the app
  private get stripe(): Stripe {
    if (!this.stripeClient) {
      const key = this.config.get<string>('STRIPE_SECRET_KEY');
      if (!key) throw new BadRequestException('Stripe is not configured (STRIPE_SECRET_KEY missing)');
      this.stripeClient = new Stripe(key);
    }
    return this.stripeClient;
  }

  // ======================= booking provider registry =======================

  // Each booking module calls this once at startup (see FlightBookingsService.onModuleInit)
  registerBookingProvider(type: BookingType, provider: BookingProvider): void {
    this.providers.set(type, provider);
  }

  private provider(type: string): BookingProvider {
    if (!BOOKING_TYPES.includes(type as BookingType)) {
      throw new BadRequestException("type must be 'flight' or 'hotel'");
    }
    const provider = this.providers.get(type as BookingType);
    if (!provider) throw new BadRequestException(`${type} bookings are not available yet`);
    return provider;
  }

  // ======================= PAY-02: policies =======================

  getPolicies(type: string, bookingId: string, user: UserDocument) {
    return this.provider(type).getPolicies(bookingId, user._id);
  }

  acceptPolicies(type: string, bookingId: string, user: UserDocument) {
    return this.provider(type).acceptPolicies(bookingId, user._id);
  }

  // ======================= PAY-01: create / retry / read =======================

  private view(p: PaymentDocument) {
    return {
      id: p._id,
      bookingType: p.bookingType,
      bookingId: p.bookingId,
      amount: p.amount,
      currency: p.currency,
      status: p.status,
      failureReason: p.failureReason,
      stripePaymentIntentId: p.stripePaymentIntentId ?? null,
      createdAt: (p as any).createdAt,
    };
  }

  private async getOwnedPayment(paymentId: string, user: UserDocument): Promise<PaymentDocument> {
    if (!Types.ObjectId.isValid(paymentId)) throw new NotFoundException('Payment not found');
    const payment = await this.paymentModel.findOne({ _id: paymentId, user: user._id });
    if (!payment) throw new NotFoundException('Payment not found');
    return payment;
  }

  // POST /api/payments
  async createPayment(dto: CreatePaymentDto, user: UserDocument) {
    const provider = this.provider(dto.bookingType);
    // Amount computed on the server; throws if policies not accepted / hold expired
    const { amount, currency } = await provider.getPayableAmount(dto.bookingId, user._id);
    if (amount <= 0) throw new BadRequestException('Nothing to pay for this booking');

    const alreadyPaid = await this.paymentModel.exists({
      bookingType: dto.bookingType,
      bookingId: dto.bookingId,
      status: PaymentStatus.SUCCEEDED,
    });
    if (alreadyPaid) throw new ConflictException('This booking is already paid');

    // Never leave two open PaymentIntents for the same booking (no double charge)
    await this.cancelPendingFor(dto.bookingType, dto.bookingId);

    const payment = await this.paymentModel.create({
      user: user._id,
      bookingType: dto.bookingType,
      bookingId: new Types.ObjectId(dto.bookingId),
      amount,
      currency,
      status: PaymentStatus.PENDING,
    });
    return this.startIntent(payment, dto.testPaymentMethod);
  }

  // POST /api/payments/:id/retry - only failed payments, only while the hold is valid
  async retry(paymentId: string, dto: RetryPaymentDto, user: UserDocument) {
    const payment = await this.getOwnedPayment(paymentId, user);
    if (payment.status !== PaymentStatus.FAILED) {
      throw new BadRequestException('Only failed payments can be retried');
    }
    const { amount, currency } = await this.provider(payment.bookingType).getPayableAmount(
      payment.bookingId.toString(),
      user._id,
    );
    payment.amount = amount;
    payment.currency = currency;
    return this.startIntent(payment, dto.testPaymentMethod);
  }

  // GET /api/payments/:id - also re-checks Stripe while pending (fallback if no webhook)
  async getPayment(paymentId: string, user: UserDocument) {
    const payment = await this.getOwnedPayment(paymentId, user);
    if (payment.status === PaymentStatus.PENDING && payment.stripePaymentIntentId) {
      const intent = await this.stripe.paymentIntents.retrieve(payment.stripePaymentIntentId);
      await this.applyIntentStatus(payment, intent);
    }
    const fresh = await this.paymentModel.findById(payment._id);
    return this.view(fresh!);
  }

  // Creates the Stripe PaymentIntent. With a TEST payment method it is confirmed at once.
  private async startIntent(payment: PaymentDocument, testPaymentMethod?: string) {
    let clientSecret: string | null = null;
    try {
      const intent = await this.stripe.paymentIntents.create({
        amount: toCents(payment.amount),
        currency: payment.currency,
        automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
        metadata: {
          paymentId: payment._id.toString(),
          bookingType: payment.bookingType,
          bookingId: payment.bookingId.toString(),
        },
        ...(testPaymentMethod ? { payment_method: testPaymentMethod, confirm: true } : {}),
      });
      clientSecret = intent.client_secret;
      payment.stripePaymentIntentId = intent.id;
      payment.status = PaymentStatus.PENDING;
      payment.failureReason = null;
      await payment.save();
      // Ask Stripe for the result right away (server-to-server = verified, PAY-01)
      await this.applyIntentStatus(payment, intent);
    } catch (err: any) {
      if (err?.type === 'StripeCardError') {
        // Declined card: payment failed, booking stays held so the user can retry
        payment.stripePaymentIntentId = err.raw?.payment_intent?.id ?? payment.stripePaymentIntentId;
        payment.status = PaymentStatus.FAILED;
        payment.failureReason = err.message;
        await payment.save();
      } else {
        payment.status = PaymentStatus.FAILED;
        payment.failureReason = err?.message ?? 'Stripe error';
        await payment.save();
        throw new BadRequestException(`Payment could not be started: ${payment.failureReason}`);
      }
    }
    const fresh = await this.paymentModel.findById(payment._id);
    return { paymentId: fresh!._id, clientSecret, ...this.view(fresh!) };
  }

  // Reacts to the real status reported by Stripe
  private async applyIntentStatus(payment: PaymentDocument, intent: Stripe.PaymentIntent) {
    if (intent.status === 'succeeded') {
      await this.handleSucceeded(payment._id);
    } else if (intent.status === 'requires_payment_method' && intent.last_payment_error) {
      await this.handleFailed(payment._id, intent.last_payment_error.message ?? 'Payment failed');
    }
  }

  // Atomic pending|failed -> succeeded: whoever comes first (webhook or re-check) wins,
  // the other call changes nothing -> the booking is confirmed exactly once (idempotent)
  private async handleSucceeded(paymentId: Types.ObjectId) {
    const payment = await this.paymentModel.findOneAndUpdate(
      { _id: paymentId, status: { $in: [PaymentStatus.PENDING, PaymentStatus.FAILED] } },
      { $set: { status: PaymentStatus.SUCCEEDED, failureReason: null } },
      { new: true },
    );
    if (!payment) return;

    const confirmed = await this.provider(payment.bookingType).confirm(
      payment.bookingId.toString(),
      payment._id.toString(),
    );
    if (!confirmed) {
      // Money was taken but the booking expired/was cancelled meanwhile -> refund everything
      this.logger.warn(`Booking ${payment.bookingId} no longer held - refunding payment ${payment._id}`);
      await this.refund(payment._id.toString(), payment.amount, 'Booking was no longer held when payment succeeded');
    }
  }

  private async handleFailed(paymentId: Types.ObjectId, reason: string) {
    await this.paymentModel.updateOne(
      { _id: paymentId, status: PaymentStatus.PENDING },
      { $set: { status: PaymentStatus.FAILED, failureReason: reason } },
    );
  }

  // PAY-01: when a hold expires, its open PaymentIntents are cancelled
  async cancelPendingFor(bookingType: BookingType, bookingId: string) {
    const pending = await this.paymentModel.find({
      bookingType,
      bookingId,
      status: PaymentStatus.PENDING,
    });
    for (const p of pending) {
      if (p.stripePaymentIntentId) {
        try {
          await this.stripe.paymentIntents.cancel(p.stripePaymentIntentId);
        } catch (err: any) {
          this.logger.warn(`Could not cancel intent ${p.stripePaymentIntentId}: ${err?.message}`);
        }
      }
      p.status = PaymentStatus.CANCELLED;
      await p.save();
    }
  }

  // ======================= POST /api/payments/webhook =======================
  async handleWebhook(rawBody: Buffer | undefined, signature: string | undefined) {
    const secret = this.config.get<string>('STRIPE_WEBHOOK_SECRET');
    if (!secret) throw new BadRequestException('Webhook secret not configured');
    if (!rawBody || !signature) throw new BadRequestException('Missing Stripe signature');

    let event: Stripe.Event;
    try {
      // Proves the request really comes from Stripe (signed with our secret)
      event = this.stripe.webhooks.constructEvent(rawBody, signature, secret);
    } catch {
      throw new BadRequestException('Invalid Stripe signature');
    }

    if (event.type === 'payment_intent.succeeded' || event.type === 'payment_intent.payment_failed') {
      const intent = event.data.object as Stripe.PaymentIntent;
      const payment = await this.paymentModel.findOne({ stripePaymentIntentId: intent.id });
      if (payment) {
        if (event.type === 'payment_intent.succeeded') {
          await this.handleSucceeded(payment._id);
        } else {
          await this.handleFailed(payment._id, intent.last_payment_error?.message ?? 'Payment failed');
        }
      }
    }
    return { received: true };
  }

  // ======================= PAY-03: refunds =======================

  // Exported contract: PaymentsService.refund(paymentId, amount, reason)
  async refund(
    paymentId: string,
    amount: number,
    reason: string,
    policyApplied: Record<string, unknown> | null = null,
  ) {
    const payment = await this.paymentModel.findById(paymentId);
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status !== PaymentStatus.SUCCEEDED) {
      throw new BadRequestException('Only succeeded payments can be refunded');
    }
    // Never refund more than was paid; only positive refunds are issued (PAY-03)
    const refundAmount = Math.min(Math.round(amount * 100) / 100, payment.amount);
    if (refundAmount <= 0) return null;

    const refund = await this.refundModel.create({
      payment: payment._id,
      user: payment.user,
      bookingType: payment.bookingType,
      bookingId: payment.bookingId,
      amount: refundAmount,
      currency: payment.currency,
      reason,
      policyApplied,
      status: RefundStatus.PENDING,
    });

    try {
      const stripeRefund = await this.stripe.refunds.create({
        payment_intent: payment.stripePaymentIntentId!,
        amount: toCents(refundAmount),
      });
      refund.stripeRefundId = stripeRefund.id;
      refund.status =
        stripeRefund.status === 'succeeded'
          ? RefundStatus.REFUNDED
          : stripeRefund.status === 'failed' || stripeRefund.status === 'canceled'
            ? RefundStatus.FAILED
            : RefundStatus.PENDING;
    } catch (err: any) {
      refund.status = RefundStatus.FAILED;
      refund.failureReason = err?.message ?? 'Stripe refund failed';
    }
    await refund.save();

    await this.notificationsService.notify(
      payment.user,
      'refund',
      `Refund of ${refundAmount} ${payment.currency.toUpperCase()}: ${refund.status}`,
      `/refunds/${refund._id}`,
    );
    return refund;
  }

  // GET /api/refunds/:id - owner only
  async getRefund(refundId: string, user: UserDocument) {
    if (!Types.ObjectId.isValid(refundId)) throw new NotFoundException('Refund not found');
    const refund = await this.refundModel.findOne({ _id: refundId, user: user._id });
    if (!refund) throw new NotFoundException('Refund not found');
    return refund;
  }
}


