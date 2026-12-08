'use client';

// Replaces the root layout when it crashes, so it needs its own <html> and <body>
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', background: '#FBF7F2', padding: 40, textAlign: 'center' }}>
        <h1 style={{ color: '#12343B' }}>Something went wrong</h1>
        <p>Please try again.</p>
        <button onClick={reset} style={{ marginTop: 16, padding: '10px 20px', borderRadius: 12, border: 0, background: '#E8664A', color: 'white' }}>
          Try again
        </button>
      </body>
    </html>
  );
}
