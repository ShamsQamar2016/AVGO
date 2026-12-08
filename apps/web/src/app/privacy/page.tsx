import { formatDay } from '@avgo/shared';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SupportContacts } from '@/components/support-contacts';
import { PRIVACY_UPDATED, privacyPolicy } from '@/content/privacy';
import { getServerApi, publicUrl } from '@/lib/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerApi();
  return { title: t('privacy.title') };
}

/** Plain text with its http(s) links made clickable (trailing punctuation stays text). */
function linkify(text: string): ReactNode[] {
  return text.split(/(https?:\/\/[^\s]+)/).map((part, i) => {
    if (i % 2 === 0) return part;
    const url = part.replace(/[.,;:!?)»]+$/, '');
    return [
      <a key={i} href={url} className="font-medium text-brand-700 underline underline-offset-2">
        {url}
      </a>,
      part.slice(url.length),
    ];
  });
}

export default async function PrivacyPage() {
  const { api, lang, t } = await getServerApi();
  const meta = await api.meta().catch(() => null);
  const site = publicUrl();
  const sections = privacyPolicy(lang, site);
  const updated = `${formatDay(PRIVACY_UPDATED, lang)} ${PRIVACY_UPDATED.slice(0, 4)}`;

  return (
    <article className="card mx-auto max-w-3xl space-y-6 p-5 sm:p-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">{t('privacy.title')}</h1>
        <p className="text-sm text-slate-500">{t('privacy.updated', { date: updated })}</p>
      </header>
      {sections.map((section, i) => (
        <section key={section.title} className="space-y-2">
          <h2 className="text-lg font-bold">
            {i + 1}. {section.title}
          </h2>
          {section.paragraphs?.map((paragraph) => (
            <p key={paragraph} className="text-[15px] leading-relaxed text-slate-700">
              {linkify(paragraph)}
            </p>
          ))}
          {section.items && (
            <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-slate-700 marker:text-slate-400">
              {section.items.map((item) => (
                <li key={item}>{linkify(item)}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
      <section id="contacts" className="space-y-2">
        <h2 className="text-lg font-bold">
          {sections.length + 1}. {t('support.title')}
        </h2>
        <SupportContacts meta={meta} site={site} />
      </section>
    </article>
  );
}
