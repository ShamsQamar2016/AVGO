'use client';

import type { Map as LeafletMap, Marker } from 'leaflet';
import { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';
import { useLatest } from '@/lib/hooks';
import { cx } from './ui';

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const LEAFLET_PREFIX = '<a href="https://leafletjs.com" target="_blank" rel="noreferrer">Leaflet</a>';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

async function loadLeaflet() {
  // Leaflet touches `window` on import, so it is loaded only in the browser.
  const L = await import('leaflet');
  return L.default ?? L;
}

function pinIcon(L: typeof import('leaflet'), label?: string) {
  return L.divIcon({
    className: '',
    html: `<div class="avgo-pin" title="${label ? label.replace(/"/g, '&quot;') : ''}"></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -26],
  });
}

export interface MapPoint {
  id: string;
  lat: number;
  lng: number;
  /** Popup HTML-safe text. */
  title: string;
  href?: string;
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Read-only map with markers; clicking a marker shows its name with a link. */
export function PointsMap({ points, className, center }: { points: MapPoint[]; className?: string; center?: [number, number] }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: LeafletMap | null = null;
    let cancelled = false;
    void loadLeaflet().then((L) => {
      if (cancelled || !ref.current) return;
      map = L.map(ref.current, { scrollWheelZoom: false });
      map.attributionControl.setPrefix(LEAFLET_PREFIX);
      L.tileLayer(TILE_URL, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(map);
      const bounds = L.latLngBounds([]);
      for (const p of points) {
        const marker = L.marker([p.lat, p.lng], { icon: pinIcon(L, p.title) }).addTo(map);
        const title = escapeHtml(p.title);
        marker.bindPopup(p.href ? `<a href="${escapeHtml(p.href)}" style="font-weight:600">${title}</a>` : `<b>${title}</b>`);
        bounds.extend([p.lat, p.lng]);
      }
      if (points.length > 1) map.fitBounds(bounds, { padding: [32, 32], maxZoom: 15 });
      else if (points.length === 1) map.setView([points[0]!.lat, points[0]!.lng], 15);
      else map.setView(center ?? [41.2995, 69.2401], 11);
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [points, center]);

  return <div ref={ref} className={cx('overflow-hidden rounded-2xl ring-1 ring-slate-200', className ?? 'h-72')} />;
}

/** Click or drag the pin to choose a location. */
export function LocationPicker({
  value,
  onChange,
  className,
}: {
  value: { lat: number; lng: number };
  onChange(next: { lat: number; lng: number }): void;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const onChangeRef = useLatest(onChange);
  const initial = useRef(value);

  useEffect(() => {
    let cancelled = false;
    void loadLeaflet().then((L) => {
      if (cancelled || !ref.current) return;
      const start = initial.current;
      const map = L.map(ref.current).setView([start.lat, start.lng], 15);
      map.attributionControl.setPrefix(LEAFLET_PREFIX);
      L.tileLayer(TILE_URL, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(map);
      const marker = L.marker([start.lat, start.lng], { icon: pinIcon(L), draggable: true }).addTo(map);
      marker.on('dragend', () => {
        const p = marker.getLatLng();
        onChangeRef.current({ lat: round(p.lat), lng: round(p.lng) });
      });
      map.on('click', (e) => {
        marker.setLatLng(e.latlng);
        onChangeRef.current({ lat: round(e.latlng.lat), lng: round(e.latlng.lng) });
      });
      mapRef.current = map;
      markerRef.current = marker;
    });
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [onChangeRef]);

  // Follow outside changes (e.g. "use my location" or a region change).
  useEffect(() => {
    const marker = markerRef.current;
    const map = mapRef.current;
    if (!marker || !map) return;
    const current = marker.getLatLng();
    if (Math.abs(current.lat - value.lat) > 1e-6 || Math.abs(current.lng - value.lng) > 1e-6) {
      marker.setLatLng([value.lat, value.lng]);
      map.setView([value.lat, value.lng], Math.max(map.getZoom(), 14));
    }
  }, [value.lat, value.lng]);

  return <div ref={ref} className={cx('overflow-hidden rounded-2xl ring-1 ring-slate-200', className ?? 'h-72')} />;
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;
