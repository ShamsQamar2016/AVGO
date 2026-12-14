import { Download } from 'lucide-react';
import type { Metadata } from 'next';
import { LogoMark } from '@/components/logo';
import { buttonClass } from '@/components/ui';
import { getServerApi } from '@/lib/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerApi();
  return { title: t('getApp.title'), description: t('getApp.lead') };
}

/** Where Android users get the app: its Google Play page, or the APK with install steps until it is on Google Play. */
export default async function DownloadPage() {
  const { api, t } = await getServerApi();
  const app = (await api.meta().catch(() => null))?.androidApp ?? null;

  return (
    <article className="card mx-auto max-w-xl space-y-6 p-5 sm:p-8">
      <header className="flex flex-col items-center gap-4 text-center">
        <LogoMark className="size-20 rounded-[22px] shadow-lg shadow-brand-600/25" />
        <h1 className="text-2xl font-bold tracking-tight">{t('getApp.title')}</h1>
        <p className="text-[15px] leading-relaxed text-slate-700">{t('getApp.lead')}</p>
      </header>

      {app ? (
        <div className="space-y-2 text-center">
          <a href={app.url} className={buttonClass({ size: 'lg', block: true })}>
            <Download className="size-5" />
            {t(app.store === 'play' ? 'getApp.play' : 'getApp.apk')}
          </a>
          {app.store === 'apk' && <p className="text-sm text-slate-500">{t('getApp.apkNote')}</p>}
        </div>
      ) : (
        <p className="rounded-xl bg-slate-50 px-4 py-3 text-center text-[15px] text-slate-600">{t('getApp.soon')}</p>
      )}

      {app?.store === 'apk' && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">{t('getApp.howTitle')}</h2>
          <ol className="space-y-2.5">
            {t('getApp.steps')
              .split('\n')
              .map((step, i) => (
                <li key={step} className="flex gap-3 text-[15px] leading-relaxed text-slate-700">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
          </ol>
        </section>
      )}

      {app && <p className="text-center text-sm text-slate-500">{t('getApp.ios')}</p>}
    </article>
  );
}
