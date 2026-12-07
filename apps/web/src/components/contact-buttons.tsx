'use client';

import { Navigation, Phone, Send } from 'lucide-react';
import { useLang } from '@/lib/i18n';
import { openExternal } from '@/lib/telegram';
import { buttonClass, cx } from './ui';

/** Call / Telegram / route buttons for a business. */
export function ContactButtons({
  phone,
  telegram,
  lat,
  lng,
  className,
  size = 'md',
}: {
  phone: string;
  telegram: string | null;
  lat?: number;
  lng?: number;
  className?: string;
  size?: 'sm' | 'md';
}) {
  const { t } = useLang();
  return (
    <div className={cx('flex flex-wrap gap-2', className)}>
      <a href={`tel:${phone}`} className={buttonClass({ variant: 'secondary', size })}>
        <Phone className="size-4" />
        {t('action.call')}
      </a>
      {telegram && (
        <button type="button" onClick={() => openExternal(`https://t.me/${telegram}`)} className={buttonClass({ variant: 'secondary', size })}>
          <Send className="size-4 text-sky-500" />
          {t('action.writeTelegram')}
        </button>
      )}
      {lat != null && lng != null && (
        <button
          type="button"
          onClick={() => openExternal(`https://yandex.uz/maps/?rtext=~${lat},${lng}&rtt=auto`)}
          className={buttonClass({ variant: 'secondary', size })}
        >
          <Navigation className="size-4 text-emerald-600" />
          {t('action.route')}
        </button>
      )}
    </div>
  );
}
