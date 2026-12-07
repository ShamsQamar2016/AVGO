'use client';

import dynamic from 'next/dynamic';
import { useMemo } from 'react';
import { Spinner } from './ui';

function MapLoading() {
  return (
    <div className="flex h-full min-h-48 items-center justify-center rounded-2xl bg-slate-100">
      <Spinner />
    </div>
  );
}

/** Leaflet needs the browser, so the maps load on the client only. */
export const LazyPointsMap = dynamic(() => import('./map').then((m) => m.PointsMap), { ssr: false, loading: MapLoading });
export const LazyLocationPicker = dynamic(() => import('./map').then((m) => m.LocationPicker), { ssr: false, loading: MapLoading });

export function SinglePointMap({ lat, lng, title, className }: { lat: number; lng: number; title: string; className?: string }) {
  const points = useMemo(() => [{ id: 'p', lat, lng, title }], [lat, lng, title]);
  return <LazyPointsMap points={points} className={className} />;
}
