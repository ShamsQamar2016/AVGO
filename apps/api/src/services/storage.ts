import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { eq, inArray } from 'drizzle-orm';
import sharp from 'sharp';
import type { Db } from '../db';
import { mediaFiles } from '../db/schema';
import { AppError } from '../lib/errors';

export interface StoredImage {
  path: string;
  thumbPath: string;
  width: number;
  height: number;
  mime: string;
  sizeBytes: number;
}

/** Where uploaded photos are kept: on the server's disk, or in the database (hosts with no lasting disk). */
export interface Storage {
  readonly kind: 'disk' | 'db';
  saveImage(input: Buffer): Promise<StoredImage>;
  /** The file at a stored path; rejects when there is none. */
  read(rel: string): Promise<Buffer>;
  remove(rels: string[]): Promise<void>;
}

/** Longest side of stored images; Claude reads images up to ~1568 px without downscaling. */
const MAX_SIDE = 1568;
const THUMB_SIDE = 480;

const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp', 'gif', 'avif', 'heif', 'tiff']);

/** The stored paths: "2026/12/<uuid>.webp" and "2026/12/<uuid>_t.webp" for the thumbnail. */
export const STORED_PATH_RE = /^\d{4}\/\d{2}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:_t)?\.webp$/;

sharp.cache(false);

/**
 * Every upload is re-encoded to WebP: this strips EXIF data (including GPS position), applies the
 * camera rotation and bounds the size. The two stores below differ only in where the bytes go.
 */
abstract class ImageStore implements Storage {
  abstract readonly kind: 'disk' | 'db';

  async saveImage(input: Buffer): Promise<StoredImage> {
    const { main, thumb } = await encode(input).catch(() => {
      throw new AppError(400, 'UPLOAD_INVALID', 'Not a supported image');
    });

    const now = new Date();
    const dir = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const id = randomUUID();
    const rel = `${dir}/${id}.webp`;
    const relThumb = `${dir}/${id}_t.webp`;
    await this.write([
      [rel, main.data],
      [relThumb, thumb],
    ]);
    return {
      path: rel,
      thumbPath: relThumb,
      width: main.info.width,
      height: main.info.height,
      mime: 'image/webp',
      sizeBytes: main.data.length,
    };
  }

  protected abstract write(files: Array<[rel: string, data: Buffer]>): Promise<void>;
  abstract read(rel: string): Promise<Buffer>;
  abstract remove(rels: string[]): Promise<void>;
}

async function encode(input: Buffer) {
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

/** Files under UPLOAD_DIR; @fastify/static serves them. */
export class DiskStorage extends ImageStore {
  readonly kind = 'disk';
  readonly root: string;

  constructor(uploadDir: string) {
    super();
    this.root = path.resolve(uploadDir);
  }

  /** Resolves a stored relative path, refusing anything outside the upload root. */
  resolve(rel: string): string {
    const full = path.resolve(this.root, rel);
    if (!full.startsWith(this.root + path.sep)) throw new Error('Invalid storage path');
    return full;
  }

  protected async write(files: Array<[string, Buffer]>): Promise<void> {
    for (const [rel, data] of files) {
      const full = this.resolve(rel);
      await mkdir(path.dirname(full), { recursive: true });
      await writeFile(full, data);
    }
  }

  read(rel: string): Promise<Buffer> {
    return readFile(this.resolve(rel));
  }

  async remove(rels: string[]): Promise<void> {
    await Promise.all(rels.map((rel) => rm(this.resolve(rel), { force: true }).catch(() => undefined)));
  }
}

/**
 * Files in the media_files table, for hosts whose disk is wiped on every deploy. Backups of the database
 * then hold the photos too, and a move to another server is one database copy.
 */
export class DbStorage extends ImageStore {
  readonly kind = 'db';

  constructor(private readonly db: Db) {
    super();
  }

  protected async write(files: Array<[string, Buffer]>): Promise<void> {
    await this.db.insert(mediaFiles).values(files.map(([path, data]) => ({ path, data })));
  }

  async read(rel: string): Promise<Buffer> {
    const file = await this.find(rel);
    if (!file) throw new Error(`No stored file ${rel}`);
    return file;
  }

  /** The file at a stored path, or null. */
  async find(rel: string): Promise<Buffer | null> {
    if (!STORED_PATH_RE.test(rel)) return null;
    const [row] = await this.db.select({ data: mediaFiles.data }).from(mediaFiles).where(eq(mediaFiles.path, rel));
    return row?.data ?? null;
  }

  async remove(rels: string[]): Promise<void> {
    if (!rels.length) return;
    await this.db.delete(mediaFiles).where(inArray(mediaFiles.path, rels));
  }
}

export function createStorage(kind: 'disk' | 'db', uploadDir: string, db: Db): DiskStorage | DbStorage {
  return kind === 'db' ? new DbStorage(db) : new DiskStorage(uploadDir);
}
