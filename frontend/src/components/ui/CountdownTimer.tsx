'use client';

import { Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

interface CountdownTimerProps {
  /** When the hold ends (ISO string or Date), e.g. booking.expiresAt */
  expiresAt: string | Date;
  /** Called once when the time runs out */
  onExpire?: () => void;
  className?: string;
}

// FLT-19 / HTL-18: shows the time left on the 10-minute payment hold
export function CountdownTimer({ expiresAt, onExpire, className }: CountdownTimerProps) {
  // null on the server and first render -> no hydration mismatch
  const [now, setNow] = useState<number | null>(null);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    const end = new Date(expiresAt).getTime();
    let fired = false;

    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (!fired && current >= end) {
        fired = true;
        clearInterval(intervalId);
        onExpireRef.current?.();
      }
    };

    const firstId = setTimeout(tick, 0);
    const intervalId = setInterval(tick, 1000);
    return () => {
      clearTimeout(firstId);
      clearInterval(intervalId);
    };
  }, [expiresAt]);

  const end = new Date(expiresAt).getTime();
  const remaining = now === null ? null : Math.max(0, end - now);
  const expired = remaining === 0;
  const urgent = remaining !== null && remaining < 2 * 60 * 1000;

  const minutes = remaining === null ? 0 : Math.floor(remaining / 60000);
  const seconds = remaining === null ? 0 : Math.floor((remaining % 60000) / 1000);
  const text = remaining === null ? '--:--' : `${minutes}:${seconds.toString().padStart(2, '0')}`;

  return (
    <div
      role="timer"
      aria-live="polite"
      className={cn(
        'inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold',
        expired ? 'bg-danger/10 text-danger' : urgent ? 'bg-coral-soft text-coral-dark' : 'bg-sage-soft text-sage',
        className,
      )}
    >
      <Clock className="h-4 w-4" />
      {expired ? 'Hold expired' : <span>Reserved for {text}</span>}
    </div>
  );
}
