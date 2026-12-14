import { mkdirSync } from 'node:fs';
import { BlockList, isIP } from 'node:net';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import type { MetaDto } from '@avgo/shared';
import { sql } from 'drizzle-orm';
import Fastify, { LogController, type FastifyInstance, type FastifyRequest, type FastifyServerOptions } from 'fastify';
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
import { createStorage, DbStorage } from './services/storage';
import { createViews } from './services/views';

export const API_VERSION = '0.1.0';

/** Addresses inside the server or its private network: the website's server reaching the API. */
const PRIVATE_NETWORKS = new BlockList();
for (const [net, prefix] of [['10.0.0.0', 8], ['172.16.0.0', 12], ['192.168.0.0', 16], ['127.0.0.0', 8]] as const) {
  PRIVATE_NETWORKS.addSubnet(net, prefix, 'ipv4');
}
PRIVATE_NETWORKS.addSubnet('fc00::', 7, 'ipv6');
PRIVATE_NETWORKS.addAddress('::1', 'ipv6');

function isPrivateAddress(address: string | undefined): boolean {
  if (!address) return false;
  const v4 = address.startsWith('::ffff:') ? address.slice(7) : address;
  if (isIP(v4) === 4) return PRIVATE_NETWORKS.check(v4, 'ipv4');
  return isIP(address) === 6 && PRIVATE_NETWORKS.check(address, 'ipv6');
}

/**
 * The visitor's address for the request limits: the header the host's edge sets (CLIENT_IP_HEADER), else
 * the one X-Forwarded-For gives (request.ip).
 */
export function clientAddress(request: FastifyRequest, header: string): string {
  if (header) {
    const raw = request.headers[header];
    const first = (Array.isArray(raw) ? raw[0] : raw)?.split(',')[0]?.trim();
    if (first && isIP(first)) return first;
  }
  return request.ip;
}

/**
 * The website's server rendering a page: it calls the API from inside the private network, and nothing in
 * between adds X-Forwarded-For. A visitor's request always passes the edge proxy (Caddy, Render), which adds
 * it, so a visitor cannot pass for the website. Its calls carry every visitor's page views, so they are not
 * limited per address.
 */
export function isWebsiteServer(request: FastifyRequest): boolean {
  return request.headers['x-forwarded-for'] === undefined && isPrivateAddress(request.socket.remoteAddress);
}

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
    // A request must arrive whole within two minutes (a photo is 1-3 MB). A proxy that cuts an oversized body
    // (the website's server passes on at most 12 MB) leaves the rest of it waiting forever otherwise.
    requestTimeout: 120_000,
    // Health checks and image downloads would flood the request log.
    logController: new LogController({
      disableRequestLogging: (request) => request.url === '/health' || request.url.startsWith('/uploads/'),
    }),
  });

  const map = createMappers(config.uploadsBaseUrl);
  const views = createViews(db, map);
  const catalog = createCatalog(db, views);
  const storage = createStorage(config.uploadStorage, config.uploadDir, db);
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
    await app.register(rateLimit, {
      max: 300,
      timeWindow: '1 minute',
      keyGenerator: (request) => clientAddress(request, config.clientIpHeader),
      allowList: (request) => isWebsiteServer(request),
    });
  }
  await app.register(multipart, {
    limits: { fileSize: MAX_UPLOAD_BYTES, files: MAX_FILES_PER_UPLOAD, fields: 10 },
  });
  if (storage instanceof DbStorage) {
    app.get<{ Params: { '*': string } }>('/uploads/*', async (request, reply) => {
      const file = await storage.find(request.params['*']);
      // Sent here: the API's error handler is set up after this route.
      if (!file) return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'File not found' } });
      // File names are random UUIDs and never change.
      return reply.header('content-type', 'image/webp').header('cache-control', 'public, max-age=31536000, immutable').send(file);
    });
  } else {
    mkdirSync(storage.root, { recursive: true });
    await app.register(fastifyStatic, {
      root: storage.root,
      prefix: '/uploads/',
      decorateReply: false,
      // File names are random UUIDs and never change.
      maxAge: '365d',
      immutable: true,
    });
  }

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
