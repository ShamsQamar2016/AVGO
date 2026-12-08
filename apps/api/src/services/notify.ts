import { isLang, translate, type I18nKey, type Lang, type TParams } from '@avgo/shared';
import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';
import type { Db } from '../db';
import { notifications, users } from '../db/schema';

export type NotificationKey =
  | 'newBooking'
  | 'bookingStatus'
  | 'newOrder'
  | 'orderStatus'
  | 'newRequest'
  | 'newOffer'
  | 'offerAccepted'
  | 'newReview';

export interface NotifyInput {
  userId: string;
  key: NotificationKey;
  /** Placeholder values, computed in the recipient's language. */
  params: (lang: Lang) => TParams;
  /** In-app path the notification opens, e.g. "/me/bookings". */
  path: string;
  data?: Record<string, unknown>;
}

/** Sends a message to a Telegram chat; implemented by the bot. */
export interface TelegramSender {
  send(chatId: number, html: string, button?: { text: string; path: string }): Promise<void>;
}

export const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Stores in-app notifications and mirrors them to Telegram when the user linked it.
 * Never throws: a failed notification must not fail the action that caused it.
 */
export class Notifier {
  telegram: TelegramSender | null = null;

  constructor(
    private readonly db: Db,
    private readonly log: FastifyBaseLogger,
  ) {}

  async send(input: NotifyInput | NotifyInput[]): Promise<void> {
    const list = Array.isArray(input) ? input : [input];
    if (!list.length) return;
    try {
      const recipients = await this.db
        .select({ id: users.id, lang: users.lang, telegramId: users.telegramId, isBlocked: users.isBlocked })
        .from(users)
        .where(inArray(users.id, [...new Set(list.map((n) => n.userId))]));
      const byId = new Map(recipients.map((r) => [r.id, r]));

      const rows = list
        .filter((n) => byId.has(n.userId) && !byId.get(n.userId)!.isBlocked)
        .map((n) => {
          const r = byId.get(n.userId)!;
          const lang: Lang = isLang(r.lang) ? r.lang : 'uz';
          const params = n.params(lang);
          return {
            input: n,
            lang,
            telegramId: r.telegramId,
            row: {
              userId: n.userId,
              type: n.key,
              title: translate(lang, `notif.${n.key}.title`, params),
              body: translate(lang, `notif.${n.key}.body`, params),
              data: { ...n.data, path: n.path },
            },
          };
        });
      if (!rows.length) return;
      await this.db.insert(notifications).values(rows.map((r) => r.row));

      const telegram = this.telegram;
      if (telegram) {
        await Promise.all(
          rows
            .filter((r) => r.telegramId != null)
            .map((r) =>
              telegram
                .send(r.telegramId!, `<b>${escapeHtml(r.row.title)}</b>\n${escapeHtml(r.row.body)}`, {
                  text: translate(r.lang, 'notif.open'),
                  path: r.input.path,
                })
                .catch((err: unknown) => this.log.warn({ err, userId: r.row.userId }, 'Telegram notification failed')),
            ),
        );
      }
    } catch (err) {
      this.log.error({ err }, 'Notification failed');
    }
  }

  /** Sends an operational warning to the admins who use Telegram, each in their language. Never throws. */
  async alertAdmins(key: I18nKey, params?: TParams): Promise<void> {
    const telegram = this.telegram;
    if (!telegram) return;
    try {
      const admins = await this.db
        .select({ lang: users.lang, telegramId: users.telegramId })
        .from(users)
        .where(and(eq(users.isAdmin, true), eq(users.isBlocked, false), isNotNull(users.telegramId)));
      await Promise.all(
        admins.map((a) =>
          telegram
            .send(a.telegramId!, escapeHtml(translate(isLang(a.lang) ? a.lang : 'uz', key, params)))
            .catch((err: unknown) => this.log.warn({ err }, 'Admin alert failed')),
        ),
      );
    } catch (err) {
      this.log.error({ err }, 'Admin alert failed');
    }
  }

  private readonly pending = new Set<Promise<void>>();

  private track(work: Promise<void>): void {
    const task: Promise<void> = work.finally(() => this.pending.delete(task));
    this.pending.add(task);
  }

  /** Fire-and-forget variant for request handlers. */
  queue(input: NotifyInput | NotifyInput[]): void {
    this.track(this.send(input));
  }

  /** Fire-and-forget variant of `alertAdmins`. */
  queueAdminAlert(key: I18nKey, params?: TParams): void {
    this.track(this.alertAdmins(key, params));
  }

  /** Resolves once queued notifications are written (graceful shutdown, tests). */
  async idle(): Promise<void> {
    while (this.pending.size) await Promise.all([...this.pending]);
  }
}
