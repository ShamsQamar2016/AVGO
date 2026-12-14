import { detectLang, errorMessage, isLang, normalizePhone, translate, type I18nKey, type Lang } from '@avgo/shared';
import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { Bot, GrammyError, InlineKeyboard, Keyboard, webhookCallback, type Context } from 'grammy';
import type { AppContext } from '../context';
import { loginTokens, users } from '../db/schema';
import type { TelegramSender } from './notify';
import { attachPhone, linkTelegram, upsertTelegramUser } from './users';

export interface TelegramBot {
  bot: Bot;
  sender: TelegramSender;
  /** Registers the webhook route (webhook mode); call before the server starts listening. */
  mount(app: FastifyInstance): void;
  /** Starts long polling or sets the webhook; call after the server listens. */
  start(): Promise<void>;
  stop(): Promise<void>;
}

/**
 * The AVGO bot: opens the Mini App, confirms website logins ("/start login_<token>")
 * and stores the phone number a user shares. Notifications go out through `sender`.
 */
export function createTelegramBot(ctx: AppContext): TelegramBot {
  const { config, db, log } = ctx;
  const bot = new Bot(config.telegram.token);
  const webAppHttps = config.webAppUrl.startsWith('https://');

  const userLang = async (c: Context): Promise<Lang> => {
    if (!c.from) return 'uz';
    const [row] = await db.select({ lang: users.lang }).from(users).where(eq(users.telegramId, c.from.id));
    if (row && isLang(row.lang)) return row.lang;
    return detectLang(c.from.language_code);
  };
  const t = (lang: Lang, key: I18nKey) => translate(lang, key);

  const openKeyboard = (lang: Lang, path = '/') =>
    webAppHttps ? new InlineKeyboard().webApp(t(lang, 'bot.open'), `${config.webAppUrl}${path}`) : undefined;
  const phoneKeyboard = (lang: Lang) => new Keyboard().requestContact(t(lang, 'bot.sharePhone')).resized().oneTime();

  async function askPhone(c: Context, lang: Lang) {
    await c.reply(t(lang, 'bot.sharePhoneText'), { reply_markup: phoneKeyboard(lang) });
  }

  async function validLoginToken(token: string) {
    if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
    const [row] = await db.select().from(loginTokens).where(eq(loginTokens.token, token));
    return row && row.status === 'pending' && row.expiresAt.getTime() > Date.now() ? row : null;
  }

  /** Website login: ask first, so a login link sent by someone else cannot be confirmed by accident. */
  async function askLogin(c: Context, token: string) {
    const lang = await userLang(c);
    if (!(await validLoginToken(token))) {
      await c.reply(t(lang, 'bot.loginExpired'));
      return;
    }
    await c.reply(t(lang, 'bot.loginConfirmQuestion'), {
      reply_markup: new InlineKeyboard()
        .text(t(lang, 'bot.loginConfirmButton'), `login:${token}`)
        .text(t(lang, 'bot.loginCancelButton'), `cancel:${token}`),
    });
  }

  bot.callbackQuery(/^login:(.+)$/, async (c) => {
    const token = c.match[1]!;
    let lang = await userLang(c);
    const row = await validLoginToken(token);
    if (!row) {
      await c.answerCallbackQuery();
      await c.editMessageText(t(lang, 'bot.loginExpired'));
      return;
    }
    const user = row.userId ? await linkTelegram(db, row.userId, c.from) : await upsertTelegramUser(db, c.from);
    await db
      .update(loginTokens)
      .set({ status: 'confirmed', userId: user.id })
      .where(and(eq(loginTokens.token, token), eq(loginTokens.status, 'pending')));
    lang = isLang(user.lang) ? user.lang : lang;
    await c.answerCallbackQuery();
    await c.editMessageText(t(lang, 'bot.loginConfirmed'));
    if (!user.phone) await askPhone(c, lang);
  });

  bot.callbackQuery(/^cancel:(.+)$/, async (c) => {
    const token = c.match[1]!;
    await db
      .update(loginTokens)
      .set({ expiresAt: new Date() })
      .where(and(eq(loginTokens.token, token), eq(loginTokens.status, 'pending')));
    await c.answerCallbackQuery();
    await c.editMessageText(t(await userLang(c), 'bot.loginCancelled'));
  });

  bot.command('start', async (c) => {
    const payload = typeof c.match === 'string' ? c.match.trim() : '';
    if (payload.startsWith('login_')) {
      await askLogin(c, payload.slice('login_'.length));
      return;
    }
    const user = await upsertTelegramUser(db, c.from!);
    const lang = isLang(user.lang) ? user.lang : 'uz';
    await c.reply(t(lang, 'bot.welcome'), { reply_markup: openKeyboard(lang) });
    if (!user.phone) await askPhone(c, lang);
  });

  bot.command('help', async (c) => {
    const lang = await userLang(c);
    await c.reply(t(lang, 'bot.help'), { reply_markup: openKeyboard(lang) });
  });

  bot.command('phone', async (c) => askPhone(c, await userLang(c)));

  bot.on('message:contact', async (c) => {
    const lang = await userLang(c);
    const contact = c.message.contact;
    if (contact.user_id !== c.from.id) {
      await c.reply(t(lang, 'bot.phoneNotOwn'));
      return;
    }
    const phone = normalizePhone(contact.phone_number);
    if (!phone) {
      await c.reply(errorMessage(lang, 'PHONE_INVALID'), { reply_markup: { remove_keyboard: true } });
      return;
    }
    const user = await upsertTelegramUser(db, c.from);
    const result = await attachPhone(db, user.id, phone, config.adminPhones);
    if ('error' in result) {
      await c.reply(t(lang, 'bot.phoneTaken'), { reply_markup: { remove_keyboard: true } });
      return;
    }
    await c.reply(t(lang, 'bot.phoneSaved'), { reply_markup: { remove_keyboard: true } });
  });

  bot.on('message', async (c) => {
    const lang = await userLang(c);
    await c.reply(t(lang, 'bot.help'), { reply_markup: openKeyboard(lang) });
  });

  bot.catch((err) => {
    log.error({ err: err.error, update: err.ctx.update.update_id }, 'Telegram bot error');
  });

  const sender: TelegramSender = {
    async send(chatId, html, button) {
      const keyboard = button && webAppHttps ? new InlineKeyboard().webApp(button.text, `${config.webAppUrl}${button.path}`) : undefined;
      try {
        await bot.api.sendMessage(chatId, html, {
          parse_mode: 'HTML',
          link_preview_options: { is_disabled: true },
          ...(keyboard ? { reply_markup: keyboard } : {}),
        });
      } catch (err) {
        // 403: the user blocked the bot or never started it; nothing to do.
        if (err instanceof GrammyError && err.error_code === 403) return;
        throw err;
      }
    },
  };

  async function configureBot() {
    await bot.api
      .setMyCommands([
        { command: 'start', description: 'AVGO' },
        { command: 'phone', description: 'Telefon / Телефон' },
        { command: 'help', description: 'Yordam / Помощь' },
      ])
      .catch((err: unknown) => log.warn({ err }, 'setMyCommands failed'));
    // What Telegram shows in an empty chat before /start and in the bot's profile: Uzbek by default, Russian
    // for Russian-language apps. Saves setting them by hand in @BotFather.
    for (const lang of ['uz', 'ru'] as const) {
      const other = lang === 'uz' ? {} : { language_code: lang };
      await bot.api
        .setMyDescription(t(lang, 'bot.description'), other)
        .catch((err: unknown) => log.warn({ err, lang }, 'setMyDescription failed'));
      await bot.api
        .setMyShortDescription(t(lang, 'bot.shortDescription'), other)
        .catch((err: unknown) => log.warn({ err, lang }, 'setMyShortDescription failed'));
    }
    if (webAppHttps) {
      await bot.api
        .setChatMenuButton({ menu_button: { type: 'web_app', text: 'AVGO', web_app: { url: config.webAppUrl } } })
        .catch((err: unknown) => log.warn({ err }, 'setChatMenuButton failed'));
    }
  }

  return {
    bot,
    sender,
    mount(app) {
      if (config.telegram.mode !== 'webhook') return;
      if (!config.telegram.webhookSecret) throw new Error('TELEGRAM_MODE=webhook needs TELEGRAM_WEBHOOK_SECRET');
      // Telegram's few servers deliver every user's updates: no per-address limit (the secret token guards it).
      app.post(
        '/telegram/webhook',
        { config: { rateLimit: false } },
        webhookCallback(bot, 'fastify', { secretToken: config.telegram.webhookSecret }),
      );
    },
    async start() {
      if (config.telegram.mode === 'off') return;
      await bot.init();
      if (config.telegram.mode === 'webhook') {
        await bot.api.setWebhook(`${config.publicUrl}/telegram/webhook`, {
          secret_token: config.telegram.webhookSecret,
          allowed_updates: ['message', 'callback_query'],
        });
        log.info(`Telegram bot @${bot.botInfo.username}: webhook mode`);
      } else {
        await bot.api.deleteWebhook();
        void bot
          .start({ allowed_updates: ['message', 'callback_query'], onStart: (me) => log.info(`Telegram bot @${me.username}: polling`) })
          .catch((err: unknown) => log.error({ err }, 'Telegram polling stopped'));
      }
      await configureBot();
    },
    async stop() {
      if (bot.isRunning()) await bot.stop();
    },
  };
}
