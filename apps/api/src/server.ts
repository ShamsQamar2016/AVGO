import { buildApp } from './app';
import { loadConfig } from './config';
import { createDatabase } from './db';
import { runMigrations } from './db/migrate';
import { retryUntilDone } from './lib/retry';
import { startHousekeeping } from './services/housekeeping';
import { createTelegramBot } from './services/telegram';

async function main() {
  const config = loadConfig();
  const database = createDatabase(config.databaseUrl);
  if (process.env.MIGRATE_ON_START !== 'false') await runMigrations(database.db);

  const logger =
    config.env === 'development'
      ? { level: 'info', transport: { target: 'pino-pretty', options: { translateTime: 'HH:MM:ss', ignore: 'pid,hostname' } } }
      : { level: process.env.LOG_LEVEL ?? 'info' };
  const { app, ctx } = await buildApp({ config, db: database.db, logger });

  const telegram = config.telegram.mode !== 'off' ? createTelegramBot(ctx) : null;
  if (telegram) {
    telegram.mount(app);
    ctx.notify.telegram = telegram.sender;
  }

  await app.listen({ port: config.port, host: config.host });
  const stopHousekeeping = startHousekeeping(database.db, app.log);
  if (!ctx.ai.status().enabled) app.log.warn('AI is off: set ANTHROPIC_API_KEY to enable the AI features.');
  if (config.sms.devMode) app.log.warn('SMS dev mode: OTP codes are returned by the API. Turn off in production (SMS_DEV_MODE=false).');

  // On a new host the domain may not point here yet, so Telegram cannot accept the webhook: keep trying (after
  // 1, 2, 4, 8 and then every 10 minutes) and the bot starts by itself once the domain works.
  const stopBotRetries = telegram
    ? retryUntilDone(
        () => telegram.start(),
        (err, retryInMs) => app.log.error({ err }, `Telegram bot failed to start; trying again in ${retryInMs / 60_000} min`),
      )
    : () => undefined;

  const shutdown = async (signal: string) => {
    app.log.info(`${signal}: shutting down`);
    stopHousekeeping();
    stopBotRetries();
    await telegram?.stop().catch(() => undefined);
    await app.close();
    await ctx.notify.idle();
    await database.close();
    process.exit(0);
  };
  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
