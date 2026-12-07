import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { AppError } from '../lib/errors';

export interface StoredImage {
  path: string;
  thumbPath: string;
  width: number;
  height: number;
  mime: string;
  sizeBytes: number;
}

/** Longest side of stored images; Claude reads images up to ~1568 px without downscaling. */
const MAX_SIDE = 1568;
const THUMB_SIDE = 480;

const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp', 'gif', 'avif', 'heif', 'tiff']);

sharp.cache(false);

/**
 * Local-disk image storage. Every upload is re-encoded to WebP: this strips EXIF data
 * (including GPS position), applies the camera rotation and bounds the size.
 */
export class Storage {
  readonly root: string;

  constructor(uploadDir: string) {
    this.root = path.resolve(uploadDir);
  }

  async saveImage(input: Buffer): Promise<StoredImage> {
    const encoded = await this.encode(input).catch(() => {
      throw new AppError(400, 'UPLOAD_INVALID', 'Not a supported image');
    });
    const { main, thumb } = encoded;

    const now = new Date();
    const dir = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const id = randomUUID();
    const rel = `${dir}/${id}.webp`;
    const relThumb = `${dir}/${id}_t.webp`;
    await mkdir(path.join(this.root, dir), { recursive: true });
    await writeFile(path.join(this.root, rel), main.data);
    await writeFile(path.join(this.root, relThumb), thumb);
    return {
      path: rel,
      thumbPath: relThumb,
      width: main.info.width,
      height: main.info.height,
      mime: 'image/webp',
      sizeBytes: main.data.length,
    };
  }

  private async encode(input: Buffer) {
    // Only raster photo formats; SVG and other vector/document inputs are refused.
    const meta = await sharp(input, { limitInputPixels: 60_000_000 }).metadata();
    if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) throw new Error(`format ${meta.format}`);
    const base = sharp(input, { failOn: 'error', limitInputPixels: 60_000_000 }).rotate();
    const main = await base
      .clone()
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    const thumb = await base
      .clone()
      .resize({ width: THUMB_SIDE, height: THUMB_SIDE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 74 })
      .toBuffer();
    return { main, thumb };
  }

  /** Resolves a stored relative path, refusing anything outside the upload root. */
  resolve(rel: string): string {
    const full = path.resolve(this.root, rel);
    if (!full.startsWith(this.root + path.sep)) throw new Error('Invalid storage path');
    return full;
  }

  read(rel: string): Promise<Buffer> {
    return readFile(this.resolve(rel));
  }

  async remove(rels: string[]): Promise<void> {
    await Promise.all(rels.map((rel) => rm(this.resolve(rel), { force: true }).catch(() => undefined)));
  }
}
