import { PART_CATEGORIES, POPULAR_SERVICE_SLUGS, findServiceCategory, localize } from '@garago/shared';
import { ArrowRight, Camera, ClipboardList, Package, Sparkles, Store, Wrench } from 'lucide-react';
import Link from 'next/link';
import { BusinessCard, ListingCard } from '@/components/cards';
import { CategoryIcon } from '@/components/icons';
import { SmartSearch } from '@/components/smart-search';
import { LinkButton, SectionHeader } from '@/components/ui';
import { getServerApi } from '@/lib/server';

export default async function HomePage() {
  const { api, t, lang } = await getServerApi();
  const [services, parts] = await Promise.all([
    api.businesses.list({ kind: 'services', sort: 'rating', pageSize: 6 }).catch(() => null),
    api.listings.search({ sort: 'new', pageSize: 8 }).catch(() => null),
  ]);

  const quick = [
    { href: '/ai/identify', icon: Camera, label: t('home.aiButton'), tone: 'bg-accent-500 text-white' },
    { href: '/services', icon: Wrench, label: t('nav.services'), tone: 'bg-white/15 text-white' },
    { href: '/parts', icon: Package, label: t('nav.parts'), tone: 'bg-white/15 text-white' },
    { href: '/requests/new', icon: ClipboardList, label: t('home.requestButton'), tone: 'bg-white/15 text-white' },
  ];

  return (
    <div className="space-y-10">
      <section className="relative -mx-4 overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-brand-500 px-5 pb-6 pt-8 text-white sm:mx-0 sm:rounded-3xl sm:px-10 sm:pb-10 sm:pt-12">
        <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 size-80 rounded-full bg-accent-500/20 blur-3xl" />
        <div className="relative max-w-2xl">
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight sm:text-5xl">{t('home.heroTitle')}</h1>
          <p className="mt-3 text-[15px] text-white/85 sm:text-lg">{t('home.heroSubtitle')}</p>
          <SmartSearch
            big
            className="mt-6"
            examples={[t('home.example.1'), t('home.example.2'), t('home.example.3'), t('home.example.4')]}
          />
        </div>
        <div className="relative mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          {quick.map(({ href, icon: Icon, label, tone }) => (
            <Link key={href} href={href} className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-3 font-semibold ring-1 ring-white/15 transition hover:brightness-110 ${tone}`}>
              <Icon className="size-5 shrink-0" />
              <span className="text-sm leading-tight sm:text-[15px]">{label}</span>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <SectionHeader title={t('home.popularServices')} />
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          {POPULAR_SERVICE_SLUGS.map((slug) => {
            const cat = findServiceCategory(slug)!;
            return (
              <Link key={slug} href={`/services?category=${slug}`} className="chip py-2.5">
                <CategoryIcon icon={cat.icon} className="size-4 text-brand-600" />
                {localize(cat.name, lang)}
              </Link>
            );
          })}
        </div>
      </section>

      {services && services.items.length > 0 && (
        <section>
          <SectionHeader
            title={t('home.topServices')}
            action={
              <Link href="/services" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800">
                {t('action.showAll')} <ArrowRight className="size-4" />
              </Link>
            }
          />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {services.items.map((b) => (
              <BusinessCard key={b.id} business={b} />
            ))}
          </div>
        </section>
      )}

      <section className="card grid grid-cols-1 items-center gap-6 overflow-hidden p-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:p-8">
        <div>
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-accent-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-accent-600">
            <Sparkles className="size-3.5" /> AI
          </div>
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{t('home.aiTitle')}</h2>
          <p className="mt-2 max-w-xl text-[15px] text-slate-600">{t('home.aiText')}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <LinkButton href="/ai/identify" variant="accent">
              <Camera className="size-5" />
              {t('home.aiButton')}
            </LinkButton>
            <LinkButton href="/ai" variant="secondary">
              <Sparkles className="size-5" />
              {t('nav.assistant')}
            </LinkButton>
          </div>
        </div>
        <div className="hidden size-36 items-center justify-center rounded-3xl bg-gradient-to-br from-accent-400 to-accent-600 text-white shadow-xl shadow-accent-500/30 sm:flex">
          <Camera className="size-16" strokeWidth={1.6} />
        </div>
      </section>

      <section>
        <SectionHeader title={t('home.partCategories')} />
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {PART_CATEGORIES.filter((c) => c.slug !== 'other').map((cat) => (
            <Link
              key={cat.slug}
              href={`/parts?category=${cat.slug}`}
              className="card flex flex-col items-center gap-2 px-2 py-3.5 text-center transition hover:border-brand-200 hover:shadow-md"
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <CategoryIcon icon={cat.icon} className="size-5" />
              </span>
              <span className="line-clamp-2 text-xs font-semibold leading-tight text-slate-700">{localize(cat.name, lang)}</span>
            </Link>
          ))}
        </div>
      </section>

      {parts && parts.items.length > 0 && (
        <section>
          <SectionHeader
            title={t('home.latestParts')}
            action={
              <Link href="/parts" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800">
                {t('action.showAll')} <ArrowRight className="size-4" />
              </Link>
            }
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {parts.items.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="card flex flex-col items-start gap-3 p-6">
          <span className="flex size-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <ClipboardList className="size-6" />
          </span>
          <h3 className="text-lg font-bold">{t('home.requestTitle')}</h3>
          <p className="text-[15px] text-slate-600">{t('home.requestText')}</p>
          <LinkButton href="/requests/new" className="mt-auto">
            {t('home.requestButton')}
          </LinkButton>
        </div>
        <div className="card flex flex-col items-start gap-3 border-slate-900 bg-slate-900 p-6 text-white">
          <span className="flex size-11 items-center justify-center rounded-xl bg-white/10 text-accent-400">
            <Store className="size-6" />
          </span>
          <h3 className="text-lg font-bold">{t('home.forBusiness')}</h3>
          <p className="text-[15px] text-slate-300">{t('home.forBusinessText')}</p>
          <LinkButton href="/dashboard/new" variant="accent" className="mt-auto">
            {t('home.forBusinessButton')}
          </LinkButton>
        </div>
      </section>
    </div>
  );
}
