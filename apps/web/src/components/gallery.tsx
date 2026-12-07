'use client';

import type { MediaDto } from '@garago/shared';
import { ImageOff } from 'lucide-react';
import { useState } from 'react';
import { cx } from './ui';

export function Gallery({ images, alt }: { images: MediaDto[]; alt: string }) {
  const [index, setIndex] = useState(0);
  const current = images[index];
  if (!current) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <ImageOff className="size-12" />
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <a href={current.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={current.url} alt={alt} className="aspect-[4/3] w-full object-contain" />
      </a>
      {images.length > 1 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {images.map((m, i) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setIndex(i)}
              className={cx('size-16 shrink-0 overflow-hidden rounded-xl ring-2 transition', i === index ? 'ring-brand-600' : 'ring-transparent opacity-70 hover:opacity-100')}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.thumbUrl} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
