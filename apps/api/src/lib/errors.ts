import type { FastifyError, FastifyInstance } from 'fastify';
import { ZodError, type z } from 'zod';

export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly params?: Record<string, string | number>;
  readonly details?: unknown;

  constructor(status: number, code: string, message?: string, params?: Record<string, string | number>, details?: unknown) {
    super(message ?? code);
    this.status = status;
    this.code = code;
    this.params = params;
    this.details = details;
  }
}

export const badRequest = (code = 'VALIDATION', message?: string, params?: Record<string, string | number>) =>
  new AppError(400, code, message, params);
export const unauthorized = () => new AppError(401, 'UNAUTHORIZED', 'Authentication required');
export const forbidden = (code = 'FORBIDDEN') => new AppError(403, code, 'Forbidden');
export const notFound = (what = 'Resource') => new AppError(404, 'NOT_FOUND', `${what} not found`);
export const conflict = (code = 'CONFLICT', message?: string) => new AppError(409, code, message);

function zodDetails(error: ZodError) {
  return error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
}

/** Validates input with a zod schema, turning failures into a 400 with field details. */
export function parse<S extends z.ZodType>(schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data ?? {});
  if (result.success) return result.data;
  const phoneIssue = result.error.issues.find((i) => i.message === 'PHONE_INVALID');
  if (phoneIssue) throw new AppError(400, 'PHONE_INVALID', 'Invalid phone number', undefined, zodDetails(result.error));
  throw new AppError(400, 'VALIDATION', 'Invalid input', undefined, zodDetails(result.error));
}

export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error: FastifyError | AppError | ZodError | Error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.status).send({
        error: { code: error.code, message: error.message, params: error.params, details: error.details },
      });
    }
    if (error instanceof ZodError) {
      return reply.status(400).send({ error: { code: 'VALIDATION', message: 'Invalid input', details: zodDetails(error) } });
    }
    // Unique-constraint races (e.g. a double submit) surface as a conflict, not a server error.
    const pgCode = (error as { code?: string }).code ?? (error as { cause?: { code?: string } }).cause?.code;
    if (pgCode === '23505') {
      return reply.status(409).send({ error: { code: 'CONFLICT', message: 'Already exists' } });
    }
    const fastifyError = error as FastifyError;
    const status = fastifyError.statusCode ?? 500;
    if (status === 429) {
      return reply.status(429).send({ error: { code: 'RATE_LIMITED', message: 'Too many requests' } });
    }
    if (status === 413 || fastifyError.code === 'FST_REQ_FILE_TOO_LARGE' || fastifyError.code === 'FST_FILES_LIMIT') {
      return reply.status(413).send({ error: { code: 'UPLOAD_INVALID', message: 'File too large' } });
    }
    if (status >= 400 && status < 500) {
      return reply.status(status).send({ error: { code: 'VALIDATION', message: fastifyError.message } });
    }
    // The connection closed while the body was still coming (a dropped mobile connection, or the request
    // timeout ended it): nobody is left to answer and nothing is wrong with the server, so it is no error.
    if (fastifyError.code === 'ECONNRESET' && error.message === 'aborted') {
      request.log.info('The connection closed before the request finished');
      return reply.status(400).send({ error: { code: 'ABORTED', message: 'Request aborted' } });
    }
    request.log.error({ err: error }, 'Unhandled error');
    return reply.status(500).send({ error: { code: 'INTERNAL', message: 'Internal server error' } });
  });

  app.setNotFoundHandler((_request, reply) => {
    reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
  });
}
