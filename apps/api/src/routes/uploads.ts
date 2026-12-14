import type { MediaDto } from '@avgo/shared';
import { inArray } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';
import { media } from '../db/schema';
import { requireUser } from '../lib/auth';
import { AppError } from '../lib/errors';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_FILES_PER_UPLOAD = 10;

/** POST /uploads — multipart with one or more `file` fields; returns the stored images. */
export function uploadRoutes(app: FastifyInstance, ctx: AppContext) {
  const { db, map, storage } = ctx;

  app.post('/uploads', { config: { rateLimit: { max: 60, timeWindow: '10 minutes' } } }, async (request, reply) => {
    const user = requireUser(request);
    if (!request.isMultipart()) throw new AppError(400, 'UPLOAD_INVALID', 'multipart/form-data expected');
    // A visitor who is already gone sends no more of the body, and the multipart reader would wait for it
    // forever. Checked right before reading starts: once it has, a closed connection ends it with an error.
    if (request.raw.destroyed) throw new AppError(400, 'ABORTED', 'Request aborted');
    const out: MediaDto[] = [];
    const written: string[] = [];
    try {
      for await (const part of request.files()) {
        const buffer = await part.toBuffer();
        if (!buffer.length) continue;
        const stored = await storage.saveImage(buffer);
        written.push(stored.path, stored.thumbPath);
        const [row] = await db
          .insert(media)
          .values({ ownerId: user.id, ...stored })
          .returning();
        out.push(map.media(map.mediaRef(row!)));
      }
    } catch (err) {
      // Nothing half-done stays behind: a failed batch removes the files and rows it wrote.
      await storage.remove(written);
      if (out.length) {
        await db
          .delete(media)
          .where(inArray(media.id, out.map((m) => m.id)))
          .catch(() => undefined);
      }
      throw err;
    }
    if (!out.length) throw new AppError(400, 'UPLOAD_INVALID', 'No image in request');
    reply.status(201);
    return out;
  });
}
