import type { FastifyBaseLogger } from 'fastify';
import type { Config } from './config';
import type { Db } from './db';
import type { TokenService } from './lib/auth';
import type { Mappers } from './lib/dto';
import type { AiService } from './services/ai';
import type { Catalog } from './services/catalog';
import type { Notifier } from './services/notify';
import type { SmsSender } from './services/sms';
import type { Storage } from './services/storage';
import type { Views } from './services/views';

/** Everything route handlers need, created once per app. */
export interface AppContext {
  config: Config;
  db: Db;
  log: FastifyBaseLogger;
  tokens: TokenService;
  map: Mappers;
  views: Views;
  catalog: Catalog;
  sms: SmsSender;
  storage: Storage;
  notify: Notifier;
  ai: AiService;
}
