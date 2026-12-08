import { formatPhone, type MetaDto } from '@avgo/shared';
import { Globe, Mail, Phone, Send } from 'lucide-react';

/** The team's contacts from the API meta (email, phone, Telegram bot) and the site itself. */
export function SupportContacts({ meta, site }: { meta: MetaDto | null; site: string }) {
  const items = [
    meta?.support.email ? { icon: Mail, label: meta.support.email, href: `mailto:${meta.support.email}` } : null,
    meta?.support.phone ? { icon: Phone, label: formatPhone(meta.support.phone), href: `tel:${meta.support.phone}` } : null,
    meta?.telegramBot ? { icon: Send, label: `@${meta.telegramBot}`, href: `https://t.me/${meta.telegramBot}` } : null,
    { icon: Globe, label: site.replace(/^https?:\/\//, ''), href: site },
  ].filter((item) => item !== null);
  return (
    <ul className="space-y-2">
      {items.map(({ icon: Icon, label, href }) => (
        <li key={href}>
          <a href={href} className="inline-flex items-center gap-2 font-semibold text-brand-700 hover:text-brand-800">
            <Icon className="size-4" />
            {label}
          </a>
        </li>
      ))}
    </ul>
  );
}
