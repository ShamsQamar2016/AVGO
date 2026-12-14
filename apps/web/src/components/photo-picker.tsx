'use client';

import type { MediaDto } from '@avgo/shared';
import { Camera, ImagePlus, Loader2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { cx } from './ui';

const MAX_SIDE = 2000;
const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Phone photos are often 4–8 MB; scaling them down before upload makes posting fast on mobile data.
 * Falls back to the original file when the browser cannot decode it.
 */
async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1.5 * 1024 * 1024 && file.type !== 'image/heic') {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

/**
 * Uploads the files one per request: each stays within what the website's server passes on to the API, and a
 * photo that fails does not lose the ones before it. Returns the stored images and the error that stopped it.
 */
export async function uploadPhotos(files: File[]): Promise<{ uploaded: MediaDto[]; error: unknown }> {
  const uploaded: MediaDto[] = [];
  for (const file of files) {
    try {
      const blob = await shrink(file);
      if (blob.size > MAX_BYTES) throw Object.assign(new Error('too large'), { code: 'UPLOAD_INVALID' });
      const form = new FormData();
      form.append('file', blob, file.name.replace(/\.\w+$/, '') + (blob === file ? '' : '.jpg'));
      uploaded.push(...(await api.uploads.images(form)));
    } catch (error) {
      return { uploaded, error };
    }
  }
  return { uploaded, error: null };
}

/**
 * Photo field: "Take photo" opens the camera on phones, "Choose" opens the gallery.
 * Photos upload right away so the form submits instantly.
 */
export function PhotoPicker({
  value,
  onChange,
  max = 6,
  disabled = false,
  large = false,
  onError,
}: {
  value: MediaDto[];
  onChange(next: MediaDto[]): void;
  max?: number;
  disabled?: boolean;
  /** A big camera button: the main action of the page (AI flows). */
  large?: boolean;
  onError?(error: unknown): void;
}) {
  const { t } = useLang();
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const room = max - value.length;

  async function handleFiles(list: FileList | null) {
    const files = Array.from(list ?? []).slice(0, room);
    if (!files.length) return;
    setUploading(files.length);
    try {
      const { uploaded, error } = await uploadPhotos(files);
      if (uploaded.length) onChange([...value, ...uploaded].slice(0, max));
      if (error) onError?.(error);
    } finally {
      setUploading(0);
      if (cameraRef.current) cameraRef.current.value = '';
      if (galleryRef.current) galleryRef.current.value = '';
    }
  }

  const inputs = (
    <>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void handleFiles(e.target.files)} />
      <input ref={galleryRef} type="file" accept="image/*" multiple={room > 1} hidden onChange={(e) => void handleFiles(e.target.files)} />
    </>
  );

  const busy = uploading > 0;

  return (
    <div className="space-y-3">
      {inputs}
      {(value.length > 0 || busy) && (
        <div className="flex flex-wrap gap-2">
          {value.map((m) => (
            <div key={m.id} className="relative size-20 overflow-hidden rounded-xl ring-1 ring-slate-200 sm:size-24">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.thumbUrl} alt="" className="size-full object-cover" />
              {!disabled && (
                <button
                  type="button"
                  onClick={() => onChange(value.filter((x) => x.id !== m.id))}
                  className="absolute right-1 top-1 rounded-full bg-slate-900/70 p-1 text-white hover:bg-slate-900"
                  aria-label={t('action.delete')}
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          ))}
          {Array.from({ length: uploading }, (_, i) => (
            <div key={`u${i}`} className="flex size-20 items-center justify-center rounded-xl bg-slate-100 ring-1 ring-slate-200 sm:size-24">
              <Loader2 className="size-6 animate-spin text-brand-600" />
            </div>
          ))}
        </div>
      )}
      {room > 0 &&
        (large && value.length === 0 ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={disabled || busy}
              onClick={() => cameraRef.current?.click()}
              className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand-300 bg-brand-50/60 px-4 py-8 text-brand-700 transition hover:border-brand-500 hover:bg-brand-50 disabled:opacity-60"
            >
              <Camera className="size-9" />
              <span className="font-semibold">{t('action.takePhoto')}</span>
            </button>
            <button
              type="button"
              disabled={disabled || busy}
              onClick={() => galleryRef.current?.click()}
              className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-white px-4 py-8 text-slate-600 transition hover:border-slate-300 disabled:opacity-60"
            >
              <ImagePlus className="size-9" />
              <span className="font-semibold">{t('action.choosePhoto')}</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={disabled || busy} onClick={() => cameraRef.current?.click()} className={cx('chip', 'disabled:opacity-60')}>
              <Camera className="size-4" />
              {t('action.takePhoto')}
            </button>
            <button type="button" disabled={disabled || busy} onClick={() => galleryRef.current?.click()} className={cx('chip', 'disabled:opacity-60')}>
              <ImagePlus className="size-4" />
              {t('action.choosePhoto')}
            </button>
          </div>
        ))}
    </div>
  );
}
