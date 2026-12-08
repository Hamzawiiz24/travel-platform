import { Card, Container, PageHeader } from '@/components/ui';

export const metadata = { title: 'Terms and privacy' };

export default function TermsPage() {
  return (
    <Container className="max-w-3xl">
      <PageHeader title="Terms of service and privacy policy" serif />
      <Card className="space-y-4 text-sm leading-relaxed">
        <p>
          Voyage is a university project platform for planning trips and booking flights and hotels. By creating an
          account you agree to use the platform lawfully and to provide accurate information.
        </p>
        <p>
          We store your name, email, phone number (optional), preferences, bookings, itineraries and posts so the
          platform can work. Passwords are stored only as secure hashes. Payments are processed by Stripe; we never
          store card numbers.
        </p>
        <p>
          You can update your profile at any time and deactivate your account from the account page, unless you
          have upcoming confirmed bookings.
        </p>
        <p>Content you publish in the community blog must be respectful. Reported content may be hidden or removed.</p>
      </Card>
    </Container>
  );
}
