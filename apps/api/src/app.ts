import { mkdirSync } from 'node:fs';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import type { MetaDto } from '@avgo/shared';
import { sql } from 'drizzle-orm';
import Fastify, { LogController, type FastifyInstance, type FastifyServerOptions } from 'fastify';
import type { Config } from './config';
import type { AppContext } from './context';
import type { Db } from './db';
import { registerAuthHook, TokenService } from './lib/auth';
import { createMappers } from './lib/dto';
import { registerErrorHandler } from './lib/errors';
import { adminRoutes } from './routes/admin';
import { aiRoutes } from './routes/ai';
import { authRoutes } from './routes/auth';
import { bookingRoutes } from './routes/bookings';
import { businessRoutes } from './routes/businesses';
import { listingRoutes } from './routes/listings';
import { meRoutes } from './routes/me';
import { orderRoutes } from './routes/orders';
import { requestRoutes } from './routes/requests';
import { MAX_FILES_PER_UPLOAD, MAX_UPLOAD_BYTES, uploadRoutes } from './routes/uploads';
import { createAiService, type AiModel } from './services/ai';
import { createCatalog } from './services/catalog';
import { Notifier } from './services/notify';
import { createSms, type SmsSender } from './services/sms';
import { Storage } from './services/storage';
import { createViews } from './services/views';

export const API_VERSION = '0.1.0';

export interface BuildOptions {
  config: Config;
  db: Db;
  logger?: FastifyServerOptions['logger'];
  /** Overrides for tests. */
  sms?: SmsSender;
  aiModel?: AiModel | null;
}

export async function buildApp(options: BuildOptions): Promise<{ app: FastifyInstance; ctx: AppContext }> {
  const { config, db } = options;
  const app = Fastify({
    logger: options.logger ?? false,
    trustProxy: true,
    bodyLimit: 1024 * 1024,
    // Health checks and image downloads would flood the request log.
    logController: new LogController({
      disableRequestLogging: (request) => request.url === '/health' || request.url.startsWith('/uploads/'),
    }),
  });

  mkdirSync(config.uploadDir, { recursive: true });
  const map = createMappers(config.uploadsBaseUrl);
  const views = createViews(db, map);
  const catalog = createCatalog(db, views);
  const storage = new Storage(config.uploadDir);
  const ctx: AppContext = {
    config,
    db,
    log: app.log,
    tokens: new TokenService(config.jwtSecret),
    map,
    views,
    catalog,
    sms: options.sms ?? createSms(config, app.log),
    storage,
    notify: new Notifier(db, app.log),
    ai: createAiService({ config, db, log: app.log, catalog, views, storage, model: options.aiModel }),
  };

  await app.register(helmet, {
    // JSON API and images only; images are embedded by the web app and the mobile app.
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });
  // @fastify/cors allows only GET/HEAD/POST by default; the API also updates with PATCH and deletes.
  await app.register(cors, { origin: config.corsOrigins, methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE'], maxAge: 86400 });
  if (config.env !== 'test') {
    await app.register(rateLimit, { max: 300, timeWindow: '1 minute' });
  }
  await app.register(multipart, {
    limits: { fileSize: MAX_UPLOAD_BYTES, files: MAX_FILES_PER_UPLOAD, fields: 10 },
  });
  await app.register(fastifyStatic, {
    root: storage.root,
    prefix: '/uploads/',
    decorateReply: false,
    // File names are random UUIDs and never change.
    maxAge: '365d',
    immutable: true,
  });

  registerErrorHandler(app);
  registerAuthHook(app, db, ctx.tokens);

  app.get('/health', async (_request, reply) => {
    try {
      await db.execute(sql`select 1`);
      return { ok: true };
    } catch {
      return reply.status(503).send({ ok: false });
    }
  });

  await app.register(
    async (api) => {
      api.get(
        '/meta',
        async (): Promise<MetaDto> => ({
          version: API_VERSION,
          ai: ctx.ai.status(),
          telegramBot: config.telegram.token && config.telegram.username ? config.telegram.username : null,
          smsDevMode: config.sms.devMode,
          support: { email: config.support.email || null, phone: config.support.phone || null },
          androidApp: config.androidApp,
        }),
      );
      authRoutes(api, ctx);
      meRoutes(api, ctx);
      businessRoutes(api, ctx);
      listingRoutes(api, ctx);
      bookingRoutes(api, ctx);
      orderRoutes(api, ctx);
      requestRoutes(api, ctx);
      uploadRoutes(api, ctx);
      aiRoutes(api, ctx);
      adminRoutes(api, ctx);
    },
    { prefix: '/api/v1' },
  );

  return { app, ctx };
}
