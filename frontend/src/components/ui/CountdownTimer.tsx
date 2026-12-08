'use client';

import { Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

// FLT-22 / HTL-18: shows the time left on a payment hold and calls onExpire once when it reaches 0
export function CountdownTimer({
  expiresAt,
  onExpire,
  label = 'Time left to pay',
}: {
  expiresAt: string | Date;
  onExpire?: () => void;
  label?: string;
}) {
  const [now, setNow] = useState<number | null>(null);
  const expiredCalled = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  if (now === null) return null; // avoids a server/browser time mismatch

  const remaining = Math.max(0, new Date(expiresAt).getTime() - now);
  const expired = remaining === 0;
  if (expired && !expiredCalled.current) {
    expiredCalled.current = true;
    setTimeout(() => onExpireRef.current?.(), 0);
  }

  const minutes = Math.floor(remaining / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);

  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold',
        expired || remaining < 60000 ? 'bg-danger/10 text-danger' : 'bg-amber/15 text-[#8A5D00]',
      )}
    >
      <Clock className="h-4 w-4" />
      {expired ? 'Hold expired' : `${label}: ${minutes}:${String(seconds).padStart(2, '0')}`}
    </div>
  );
}
