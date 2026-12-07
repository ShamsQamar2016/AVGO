import type { FastifyBaseLogger } from 'fastify';
import type { Config } from '../config';

export interface SmsSender {
  send(phone: string, text: string): Promise<void>;
}

/** Development sender: prints the message to the log instead of sending it. */
export class ConsoleSms implements SmsSender {
  readonly sent: Array<{ phone: string; text: string }> = [];

  constructor(private readonly log?: FastifyBaseLogger) {}

  async send(phone: string, text: string): Promise<void> {
    this.sent.push({ phone, text });
    if (this.sent.length > 100) this.sent.shift();
    this.log?.info({ phone }, `[sms] ${text}`);
  }
}

/**
 * Eskiz.uz SMS gateway (https://notify.eskiz.uz). The token lives 30 days; it is fetched on
 * first use and renewed once when a request returns 401. Message texts must match a template
 * approved in the Eskiz cabinet.
 */
export class EskizSms implements SmsSender {
  private token: string | null = null;
  private readonly base = 'https://notify.eskiz.uz/api';

  constructor(
    private readonly options: { email: string; password: string; from: string },
    private readonly log?: FastifyBaseLogger,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private async login(): Promise<string> {
    const body = new FormData();
    body.set('email', this.options.email);
    body.set('password', this.options.password);
    const res = await this.fetchImpl(`${this.base}/auth/login`, { method: 'POST', body });
    if (!res.ok) throw new Error(`Eskiz login failed: HTTP ${res.status}`);
    const data = (await res.json()) as { data?: { token?: string } };
    const token = data.data?.token;
    if (!token) throw new Error('Eskiz login failed: no token in response');
    this.token = token;
    return token;
  }

  private async post(phone: string, text: string, token: string): Promise<Response> {
    const body = new FormData();
    body.set('mobile_phone', phone.replace(/^\+/, ''));
    body.set('message', text);
    body.set('from', this.options.from);
    return this.fetchImpl(`${this.base}/message/sms/send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body,
    });
  }

  async send(phone: string, text: string): Promise<void> {
    let res = await this.post(phone, text, this.token ?? (await this.login()));
    if (res.status === 401) res = await this.post(phone, text, await this.login());
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      this.log?.error({ status: res.status, detail: detail.slice(0, 300) }, 'Eskiz SMS failed');
      throw new Error(`SMS send failed: HTTP ${res.status}`);
    }
  }
}

export function createSms(config: Config, log?: FastifyBaseLogger): SmsSender {
  if (config.sms.provider === 'eskiz') {
    if (!config.sms.eskizEmail || !config.sms.eskizPassword) {
      throw new Error('SMS_PROVIDER=eskiz needs ESKIZ_EMAIL and ESKIZ_PASSWORD');
    }
    return new EskizSms({ email: config.sms.eskizEmail, password: config.sms.eskizPassword, from: config.sms.eskizFrom }, log);
  }
  return new ConsoleSms(log);
}
