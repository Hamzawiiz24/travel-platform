'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { apiFetch } from '@/lib/api';
import type { BookingType } from './PolicyAcceptance';

// PAY-01: pay for a held booking with Stripe (test mode). Card data goes straight to Stripe,
// never to our backend. The webhook is the source of truth; we poll GET /api/payments/:id.
// Shared by flights (P2) and hotels (P3).

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = publishableKey ? loadStripe(publishableKey) : null;

export interface PaymentView {
  id: string;
  bookingType: BookingType;
  bookingId: string;
  amount: number;
  currency: string;
  status: 'pending' | 'succeeded' | 'failed' | string;
  failureReason?: string | null;
}

export interface PaymentStart extends PaymentView {
  paymentId: string;
  clientSecret: string | null;
}

interface StripePaymentProps {
  bookingType: BookingType;
  bookingId: string;
  // Called when the backend says the payment succeeded (booking is confirmed)
  onConfirmed: (paymentId: string) => void;
}

function errorText(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'Something went wrong. Please try again.';
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

const buttonClass =
  'w-full rounded-full bg-coral px-5 py-3 font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50';

export function StripePayment({ bookingType, bookingId, onConfirmed }: StripePaymentProps) {
  const [intent, setIntent] = useState<PaymentStart | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [restarting, setRestarting] = useState(false);

  // Only ONE POST /api/payments per booking, even when React runs effects twice in dev (strict mode).
  // (A second POST would cancel the first payment intent.)
  const startRef = useRef<{ key: string; promise: Promise<PaymentStart> } | null>(null);

  useEffect(() => {
    const key = `${bookingType}:${bookingId}`;
    if (!startRef.current || startRef.current.key !== key) {
      startRef.current = {
        key,
        promise: apiFetch<PaymentStart>('/payments', { method: 'POST', body: { bookingType, bookingId } }),
      };
    }
    let alive = true;
    startRef.current.promise
      .then((p) => {
        if (alive) setIntent(p);
      })
      .catch((e) => {
        if (alive) setError(errorText(e));
      });
    return () => {
      alive = false;
    };
  }, [bookingType, bookingId]);

  // After a decline: get a fresh payment intent (retry if the backend marked it failed, otherwise start again)
  async function restart(paymentId: string, message?: string) {
    setRestarting(true);
    setError(message ?? null);
    try {
      const current = await apiFetch<PaymentView>(`/payments/${paymentId}`);
      if (current.status === 'succeeded') {
        onConfirmed(paymentId);
        return;
      }
      const next =
        current.status === 'failed'
          ? await apiFetch<PaymentStart>(`/payments/${paymentId}/retry`, { method: 'POST', body: {} })
          : await apiFetch<PaymentStart>('/payments', { method: 'POST', body: { bookingType, bookingId } });
      setIntent(next);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setRestarting(false);
    }
  }

  if (!stripePromise) {
    return (
      <p role="alert" className="text-sm text-coral">
        Payments are not configured (NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY is missing).
      </p>
    );
  }

  if (!intent) {
    return error ? (
      <p role="alert" className="text-sm text-coral">
        {error}
      </p>
    ) : (
      <p className="text-sm text-muted">Preparing secure payment...</p>
    );
  }

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-white p-5">
      <div className="flex items-baseline justify-between">
        <h3 className="font-serif text-lg text-ink">Payment</h3>
        <p className="text-ink">
          Total: <span className="font-semibold">{intent.amount.toFixed(2)} {intent.currency.toUpperCase()}</span>
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}

      {intent.clientSecret ? (
        <Elements
          key={intent.clientSecret}
          stripe={stripePromise}
          options={{ clientSecret: intent.clientSecret, appearance: { theme: 'stripe' } }}
        >
          <CheckoutForm
            paymentId={intent.paymentId}
            disabled={restarting}
            onConfirmed={onConfirmed}
            onDeclined={(message) => void restart(intent.paymentId, message)}
          />
        </Elements>
      ) : (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-coral">
            {intent.failureReason ?? 'Could not start the payment.'}
          </p>
          <button
            type="button"
            className={buttonClass}
            disabled={restarting}
            onClick={() => void restart(intent.paymentId)}
          >
            {restarting ? 'Please wait...' : 'Try again'}
          </button>
        </div>
      )}

      <p className="text-xs text-muted">Test mode: use card 4242 4242 4242 4242, any future date, any CVC.</p>
    </section>
  );
}

interface CheckoutFormProps {
  paymentId: string;
  disabled: boolean;
  onConfirmed: (paymentId: string) => void;
  onDeclined: (message: string) => void;
}

function CheckoutForm({ paymentId, disabled, onConfirmed, onDeclined }: CheckoutFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setStatus(null);

    const { error, paymentIntent } = await stripe.confirmPayment({ elements, redirect: 'if_required' });

    if (error) {
      setBusy(false);
      if (error.type === 'validation_error') {
        // Wrong/missing card fields: let the user fix them, same payment
        setStatus(error.message ?? 'Please check your card details.');
        return;
      }
      onDeclined(error.message ?? 'Your card was declined. Please try another card.');
      return;
    }

    if (paymentIntent && paymentIntent.status !== 'succeeded' && paymentIntent.status !== 'processing') {
      setBusy(false);
      onDeclined('The payment was not completed. Please try again.');
      return;
    }

    // Stripe accepted it - wait for our backend (webhook or re-check) to confirm the booking
    setStatus('Payment received. Confirming your booking...');
    for (let i = 0; i < 15; i++) {
      try {
        const p = await apiFetch<PaymentView>(`/payments/${paymentId}`);
        if (p.status === 'succeeded') {
          onConfirmed(paymentId);
          return;
        }
        if (p.status === 'failed') {
          setBusy(false);
          onDeclined(p.failureReason ?? 'The payment failed. Please try again.');
          return;
        }
      } catch {
        // network hiccup - keep polling
      }
      await sleep(2000);
    }
    setBusy(false);
    setStatus('Your payment is still being confirmed. Please check My bookings in a minute.');
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />
      <button type="submit" className={buttonClass} disabled={!stripe || busy || disabled}>
        {busy ? 'Processing...' : 'Pay now'}
      </button>
      {status && <p className="text-sm text-body">{status}</p>}
    </form>
  );
}