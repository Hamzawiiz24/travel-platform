import { Types } from 'mongoose';
import { PaymentsService } from './payments.service';

function makeService(deps: Record<string, unknown>): any {
  const svc = Object.create(PaymentsService.prototype);
  return Object.assign(svc, deps);
}

describe('PaymentsService (PAY-01)', () => {
  it('does NOT confirm a booking when the payment did not newly succeed', async () => {
    const provider = { confirm: jest.fn() };
    const paymentModel = { findOneAndUpdate: jest.fn().mockResolvedValue(null) };
    const svc = makeService({ paymentModel, providers: new Map([['flight', provider]]) });

    await svc.handleSucceeded(new Types.ObjectId());

    expect(provider.confirm).not.toHaveBeenCalled();
  });

  it('confirms the booking exactly once even if Stripe reports success twice', async () => {
    const payment = {
      _id: new Types.ObjectId(),
      bookingType: 'flight',
      bookingId: new Types.ObjectId(),
      amount: 300,
    };
    const provider = { confirm: jest.fn().mockResolvedValue({}) };
    // webhook + re-check both arrive: only the first atomic update matches
    const paymentModel = {
      findOneAndUpdate: jest.fn().mockResolvedValueOnce(payment).mockResolvedValueOnce(null),
    };
    const svc = makeService({ paymentModel, providers: new Map([['flight', provider]]) });

    await svc.handleSucceeded(payment._id);
    await svc.handleSucceeded(payment._id);

    expect(provider.confirm).toHaveBeenCalledTimes(1);
    expect(provider.confirm).toHaveBeenCalledWith(payment.bookingId.toString(), payment._id.toString());
  });
});
