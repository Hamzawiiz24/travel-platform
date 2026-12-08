import type { Metadata } from 'next';
import { Inter, Playfair_Display } from 'next/font/google';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { Footer } from '@/components/layout/Footer';
import { Navbar } from '@/components/layout/Navbar';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const playfair = Playfair_Display({ subsets: ['latin'], variable: '--font-playfair' });

// Default SEO metadata; pages override it with their own metadata / generateMetadata
export const metadata: Metadata = {
  title: { default: 'Voyage - Travel planning and booking', template: '%s | Voyage' },
  description: 'Flights, hotels, day-by-day itineraries, budgets and travel stories in one place.',
};

// The root layout does NOT read cookies, so public pages can be static / ISR.
// The logged-in user is loaded in the browser by AuthProvider.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`}>
      <body className="flex min-h-screen flex-col bg-cream font-sans text-body antialiased">
        <AuthProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
