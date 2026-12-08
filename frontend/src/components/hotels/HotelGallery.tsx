'use client';

import { useState } from 'react';

type Props = { images: { id: string; url: string }[]; name: string };

// HTL-02: photo gallery - click a thumbnail to show it big (client component: state + clicks)
export default function HotelGallery({ images, name }: Props) {
  const [active, setActive] = useState(0);

  if (images.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-2xl bg-sand text-muted">No photos yet</div>
    );
  }

  return (
    <div className="space-y-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={images[active]?.url}
        alt={`${name} photo ${active + 1}`}
        className="h-64 w-full rounded-2xl object-cover sm:h-96"
      />
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setActive(index)}
              className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 ${
                index === active ? 'border-coral' : 'border-transparent'
              }`}
              aria-label={`Show photo ${index + 1}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
