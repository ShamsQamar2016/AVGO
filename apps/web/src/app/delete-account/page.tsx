import type { Metadata } from 'next';
import { DeleteAccountPanel } from './panel';
import { SupportContacts } from '@/components/support-contacts';
import { getServerApi, publicUrl } from '@/lib/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerApi();
  return { title: t('account.deleteTitle') };
}

/** Public page on how to delete an account (the link app stores ask for). */
export default async function DeleteAccountPage() {
  const { api, t } = await getServerApi();
  const meta = await api.meta().catch(() => null);
  const deleted = t('account.deleteWhatList').split('\n');

  return (
    <article className="card mx-auto max-w-2xl space-y-6 p-5 sm:p-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">{t('account.deleteTitle')}</h1>
        <p className="text-[15px] leading-relaxed text-slate-700">{t('account.deleteIntro')}</p>
      </header>

      <DeleteAccountPanel />

      <section className="space-y-2">
        <h2 className="text-lg font-bold">{t('account.deleteHow')}</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-slate-700 marker:text-slate-400">
          <li>{t('account.deleteHowApp')}</li>
          <li>{t('account.deleteHowWeb')}</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold">{t('account.deleteWhat')}</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-slate-700 marker:text-slate-400">
          {deleted.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p className="text-[15px] leading-relaxed text-slate-700">{t('account.deleteKept')}</p>
      </section>

      <section className="space-y-2">
        <p className="text-[15px] text-slate-700">{t('account.noAccess')}</p>
        <SupportContacts meta={meta} site={publicUrl()} />
      </section>
    </article>
  );
}
