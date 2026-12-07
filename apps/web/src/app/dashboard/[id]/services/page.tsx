'use client';

import { findServiceCategory, formatPrice, localize, type OfferingDto } from '@garago/shared';
import { Clock, Pencil, Plus, Trash2, Wrench } from 'lucide-react';
import { useState } from 'react';
import { Modal, useFeedback } from '@/components/client-ui';
import { CategoryIcon } from '@/components/icons';
import { ServiceCategorySelect } from '@/components/selects';
import { Alert, Badge, Button, EmptyState, Field } from '@/components/ui';
import { api } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { useLang } from '@/lib/i18n';

interface Draft {
  id?: string;
  categorySlug: string;
  name: string;
  description: string;
  priceFrom: string;
  priceTo: string;
  durationMin: number;
  isActive: boolean;
}

const EMPTY: Draft = { categorySlug: '', name: '', description: '', priceFrom: '', priceTo: '', durationMin: 60, isActive: true };
const money = (v: string) => (v.replace(/\D/g, '') ? Number(v.replace(/\D/g, '')) : null);
const group = (v: string) => v.replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export default function OfferingsPage() {
  const { t, lang, errorText } = useLang();
  const { business, setBusiness } = useBusiness();
  const { toast, confirm } = useFeedback();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const offerings = business.offerings;

  const setOfferings = (next: OfferingDto[]) => setBusiness({ ...business, offerings: next });

  async function save() {
    if (!draft) return;
    if (!draft.categorySlug || draft.name.trim().length < 2) {
      setError(!draft.categorySlug ? t('common.category') : t('biz.offeringName'));
      return;
    }
    const priceFrom = money(draft.priceFrom);
    const priceTo = money(draft.priceTo);
    if (priceFrom != null && priceTo != null && priceTo < priceFrom) {
      setError(`${t('biz.priceTo')} ≥ ${t('biz.priceFrom')}`);
      return;
    }
    setBusy(true);
    setError(null);
    const body = {
      categorySlug: draft.categorySlug,
      name: draft.name.trim(),
      description: draft.description.trim(),
      priceFrom,
      priceTo,
      durationMin: draft.durationMin,
      isActive: draft.isActive,
    };
    try {
      if (draft.id) {
        const updated = await api.businesses.updateOffering(business.id, draft.id, body);
        setOfferings(offerings.map((o) => (o.id === updated.id ? updated : o)));
      } else {
        const created = await api.businesses.addOffering(business.id, { ...body, description: body.description || undefined });
        setOfferings([...offerings, created]);
      }
      setDraft(null);
      toast(t('common.saved'));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(o: OfferingDto) {
    if (!(await confirm({ title: `${t('action.delete')}: ${o.name}?`, danger: true, confirmText: t('action.delete') }))) return;
    try {
      await api.businesses.deleteOffering(business.id, o.id);
      setOfferings(offerings.filter((x) => x.id !== o.id));
    } catch (err) {
      toast(errorText(err), 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          onClick={() => {
            setError(null);
            setDraft(EMPTY);
          }}
        >
          <Plus className="size-5" />
          {t('biz.addOffering')}
        </Button>
      </div>
      {offerings.length === 0 ? (
        <EmptyState icon={<Wrench className="size-6" />} title={t('services.noOfferings')} />
      ) : (
        <div className="card divide-y divide-slate-100">
          {offerings.map((o) => {
            const cat = findServiceCategory(o.categorySlug);
            return (
              <div key={o.id} className="flex items-center gap-3 p-4">
                <span className="hidden size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 sm:flex">
                  <CategoryIcon icon={cat?.icon ?? 'other'} className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {o.name}
                    {!o.isActive && <Badge>{t('biz.listingStatus.archived')}</Badge>}
                  </p>
                  <p className="flex flex-wrap gap-x-3 text-sm text-slate-500">
                    {cat && <span>{localize(cat.name, lang)}</span>}
                    {o.priceFrom != null && <span className="font-semibold text-slate-800">{t('common.priceFrom', { price: formatPrice(o.priceFrom, lang) })}</span>}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3.5" />
                      {t('common.minutes', { n: o.durationMin })}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setDraft({
                      id: o.id,
                      categorySlug: o.categorySlug,
                      name: o.name,
                      description: o.description ?? '',
                      priceFrom: o.priceFrom != null ? group(String(o.priceFrom)) : '',
                      priceTo: o.priceTo != null ? group(String(o.priceTo)) : '',
                      durationMin: o.durationMin,
                      isActive: o.isActive,
                    });
                  }}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                  aria-label={t('action.edit')}
                >
                  <Pencil className="size-4" />
                </button>
                <button type="button" onClick={() => void remove(o)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={t('action.delete')}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? t('biz.offeringEdit') : t('biz.addOffering')}>
        {draft && (
          <div className="space-y-4">
            <Field label={t('common.category')}>
              <ServiceCategorySelect
                value={draft.categorySlug}
                emptyLabel="—"
                onChange={(categorySlug) => {
                  const cat = findServiceCategory(categorySlug);
                  setDraft({ ...draft, categorySlug, name: draft.name || (cat ? localize(cat.name, lang) : '') });
                }}
              />
            </Field>
            <Field label={t('biz.offeringName')}>
              <input className="field" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={100} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('biz.priceFrom')}>
                <input className="field" inputMode="numeric" value={draft.priceFrom} onChange={(e) => setDraft({ ...draft, priceFrom: group(e.target.value) })} />
              </Field>
              <Field label={t('biz.priceTo')} optional optionalText={t('common.optional')}>
                <input className="field" inputMode="numeric" value={draft.priceTo} onChange={(e) => setDraft({ ...draft, priceTo: group(e.target.value) })} />
              </Field>
            </div>
            <Field label={t('biz.durationMin')}>
              <select className="field" value={draft.durationMin} onChange={(e) => setDraft({ ...draft, durationMin: Number(e.target.value) })}>
                {[...new Set([15, 30, 45, 60, 90, 120, 180, 240, 360, 480, draft.durationMin])].sort((a, b) => a - b).map((m) => (
                  <option key={m} value={m}>
                    {t('common.minutes', { n: m })}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('common.description')} optional optionalText={t('common.optional')}>
              <textarea className="field min-h-20" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} maxLength={500} />
            </Field>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" className="size-4 accent-brand-600" checked={draft.isActive} onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })} />
              {t('biz.listingStatus.active')}
            </label>
            {error && <Alert>{error}</Alert>}
            <Button block size="lg" loading={busy} onClick={() => void save()}>
              {t('action.save')}
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
