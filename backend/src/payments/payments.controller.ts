import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { ApiCookieAuth, ApiExcludeEndpoint, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto, RetryPaymentDto } from './dto/payment.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/enums/role.enum';
import type { UserDocument } from '../users/schemas/user.schema';

@ApiTags('Payments & Refunds')
@Controller() // full paths below: /api/bookings/..., /api/payments/..., /api/refunds/...
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  // ---------- PAY-02: policies before payment ----------

  @Get('bookings/:type/:id/policies')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.USER)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'PAY-02 Show provider policies of my booking (type = flight | hotel)' })
  getPolicies(@Param('type') type: string, @Param('id') id: string, @CurrentUser() user: UserDocument) {
    return this.paymentsService.getPolicies(type, id, user);
  }

  @Post('bookings/:type/:id/accept-policies')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.USER)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'PAY-02 Accept the policies (stored with a timestamp)' })
  acceptPolicies(@Param('type') type: string, @Param('id') id: string, @CurrentUser() user: UserDocument) {
    return this.paymentsService.acceptPolicies(type, id, user);
  }

  // ---------- PAY-01: payments (fixed paths first: webhook before :id) ----------

  // Called by Stripe, not by users: no login, but the Stripe signature is verified
  @Post('payments/webhook')
  @HttpCode(200)
  @ApiExcludeEndpoint()
  webhook(@Req() req: RawBodyRequest<Request>, @Headers('stripe-signature') signature?: string) {
    return this.paymentsService.handleWebhook(req.rawBody, signature);
  }

  @Post('payments')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.USER)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'PAY-01 Pay for a held booking with Stripe (test mode)' })
  create(@Body() dto: CreatePaymentDto, @CurrentUser() user: UserDocument) {
    return this.paymentsService.createPayment(dto, user);
  }

  @Post('payments/:id/retry')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.USER)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'PAY-01 Retry a failed payment while the hold is valid' })
  retry(@Param('id') id: string, @Body() dto: RetryPaymentDto, @CurrentUser() user: UserDocument) {
    return this.paymentsService.retry(id, dto, user);
  }

  @Get('payments/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.USER)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'PAY-01 Payment status (re-checks Stripe while pending)' })
  getPayment(@Param('id') id: string, @CurrentUser() user: UserDocument) {
    return this.paymentsService.getPayment(id, user);
  }

  // ---------- PAY-03: refunds ----------

  @Get('refunds/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.USER)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'PAY-03 Refund status (owner only)' })
  getRefund(@Param('id') id: string, @CurrentUser() user: UserDocument) {
    return this.paymentsService.getRefund(id, user);
  }
}
